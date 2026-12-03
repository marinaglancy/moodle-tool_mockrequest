// This file is part of Moodle - https://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * Calls a function of the mobile app service over REST with a token, without the session cookie, and shows the response.
 *
 * The token is requested with a username and a password from login/token.php, the way the mobile app does it.
 *
 * @module     tool_mockrequest/mobile
 * @copyright  Marina Glancy
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Config from 'core/config';
import {getString} from 'core/str';
import {WsForm} from 'tool_mockrequest/local/wsform';

const SELECTORS = {
    TOKENFORM: '#tool_mockrequest_tokenform',
};

/**
 * Escapes text for HTML.
 *
 * @param {String} text
 * @returns {String}
 */
const escapeHtml = (text) => {
    const element = document.createElement('span');
    element.textContent = text;
    return element.innerHTML;
};

/**
 * The form of the MobileApp WS tab.
 */
class MobileForm extends WsForm {
    /**
     * Requests a token with the username and the password and puts it into <TOKEN>.
     *
     * @param {HTMLFormElement} tokenform
     */
    async requestToken(tokenform) {
        const username = tokenform.elements.username.value;
        const button = [...tokenform.elements].find((element) => element.type === 'submit');
        button.disabled = true;
        let result;
        try {
            const response = await fetch(tokenform.action, {
                method: 'POST',
                credentials: 'omit',
                body: new URLSearchParams(new FormData(tokenform)),
            });
            const text = await response.text();
            try {
                result = JSON.parse(text);
            } catch (e) {
                result = {error: text};
            }
        } catch (e) {
            result = {error: e.message};
        } finally {
            button.disabled = false;
        }

        if (typeof result?.token === 'string' && result.token !== '') {
            this.setPlaceholder('<TOKEN>', result.token);
            this.saveValues();
            this.refresh();
            const message = await getString('tokenreceived', 'tool_mockrequest',
                {user: escapeHtml(username), token: escapeHtml(result.token)});
            this.showTokenMessage(message, null);
        } else {
            this.showTokenMessage(null, result?.error ?? JSON.stringify(result));
        }
    }

    /**
     * Sets up the event listeners and restores the saved values.
     */
    async init() {
        document.querySelector(SELECTORS.TOKENFORM).addEventListener('submit', (e) => {
            e.preventDefault();
            this.requestToken(e.target);
        });
        await super.init();
    }
}

/**
 * Initialises the form.
 *
 * @param {Number} userid id of the current user
 */
export const init = (userid) => {
    new MobileForm({
        key: `${Config.wwwroot}|${userid}|mobile`,
        fields: ['function', 'format', 'params'],
        examplePlaceholders: [
            {name: '<TOKEN>'},
            {name: '<USERID>', auto: 'userid'},
        ],
        currentValues: {userid: `${userid}`},
    }).init();
};
