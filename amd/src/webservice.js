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
 * Calls a web service function over REST with a token, without the session cookie, and shows the response.
 *
 * Site administrators can create a token for any user.
 *
 * @module     tool_mockrequest/webservice
 * @copyright  Marina Glancy
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Config from 'core/config';
import Autocomplete from 'core/form-autocomplete';
import {getString} from 'core/str';
import {WsForm} from 'tool_mockrequest/local/wsform';

const SELECTORS = {
    CREATETOKEN: '[data-action="createtoken"]',
    TOKENUSER: '#tool_mockrequest_tokenuser',
};

/**
 * The form of the Web service tab.
 */
class WebserviceForm extends WsForm {
    /**
     * Creates a token for the selected user and puts it into <TOKEN>, without reloading the page.
     *
     * @param {HTMLButtonElement} button
     */
    async createToken(button) {
        const body = new URLSearchParams({
            sesskey: Config.sesskey,
            userid: document.querySelector(SELECTORS.TOKENUSER).value || '0',
        });
        button.disabled = true;
        let result;
        try {
            const response = await fetch(button.dataset.url, {method: 'POST', body});
            result = await response.json();
        } catch (e) {
            result = {error: e.message};
        } finally {
            button.disabled = false;
        }
        if (result.token) {
            this.setPlaceholder('<TOKEN>', result.token);
            this.saveValues();
            this.refresh();
        }
        this.showTokenMessage(result.message ?? null, result.error ?? null);
    }

    /**
     * Sets up the event listeners and restores the saved values.
     */
    async init() {
        this.form.addEventListener('click', (e) => {
            if (e.target.closest(SELECTORS.CREATETOKEN)) {
                this.createToken(e.target.closest(SELECTORS.CREATETOKEN));
            }
        });
        if (document.querySelector(SELECTORS.TOKENUSER)) {
            Autocomplete.enhanceField(SELECTORS.TOKENUSER, false, 'core_user/form_user_selector', getString('search'),
                false, true, '');
        }
        await super.init();
    }
}

/**
 * Initialises the form.
 *
 * @param {Number} userid id of the current user
 */
export const init = (userid) => {
    new WebserviceForm({
        key: `${Config.wwwroot}|${userid}|webservice`,
        fields: ['function', 'format', 'params'],
        examplePlaceholders: [
            {name: '<TOKEN>'},
            {name: '<USERID>', auto: 'userid'},
        ],
        currentValues: {userid: `${userid}`},
    }).init();
};
