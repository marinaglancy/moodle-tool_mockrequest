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
 * Sends the request composed in the form with the user's cookies and shows the response.
 *
 * @module     tool_mockrequest/session
 * @copyright  Marina Glancy
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Config from 'core/config';
import {MockForm, SELECTORS, parseJson5, substitute} from 'tool_mockrequest/local/mockform';

/**
 * The form of the Session tab.
 */
class SessionForm extends MockForm {
    getTemplateText() {
        let text = this.form.elements.url.value;
        if (this.form.elements.method.value !== 'get') {
            text += '\n' + this.form.elements.body.value;
        }
        return text;
    }

    getBodyError() {
        if (this.form.elements.method.value !== 'json') {
            return null;
        }
        return parseJson5(substitute(this.form.elements.body.value, this.getPlaceholders())).error ?? null;
    }

    /**
     * Shows the body field for POST requests, with the hint for the selected method.
     */
    updateState() {
        const method = this.form.elements.method.value;
        this.form.querySelector(SELECTORS.BODY).classList.toggle('d-none', method === 'get');
        this.form.querySelectorAll(SELECTORS.BODYHINT)
            .forEach((hint) => hint.classList.toggle('d-none', hint.dataset.method !== method));
    }

    prepareRequest() {
        const placeholders = this.getPlaceholders();
        const path = substitute(this.form.elements.url.value.trim(), placeholders).replace(/#.*$/, '');
        if (!path.startsWith('/')) {
            return {error: 'errorurl'};
        }
        const method = this.form.elements.method.value;
        const url = Config.wwwroot + path;
        const options = {method: method === 'get' ? 'GET' : 'POST', credentials: 'same-origin', headers: {}};
        const body = substitute(this.form.elements.body.value, placeholders);
        if (method === 'json') {
            const parsed = parseJson5(body);
            if (parsed.error !== undefined) {
                return {error: 'errorjson'};
            }
            options.headers['Content-Type'] = 'application/json';
            options.body = parsed.value === undefined ? '' : JSON.stringify(parsed.value);
        } else if (method === 'post') {
            options.headers['Content-Type'] = 'application/x-www-form-urlencoded';
            options.body = body.trim();
        }
        return {url, options};
    }

    showRequest(request, region) {
        if (request.options.method === 'GET') {
            const link = document.createElement('a');
            link.href = request.url;
            link.target = '_blank';
            link.textContent = request.url;
            region.replaceChildren('GET ', link);
        } else {
            region.textContent = `${request.options.method} ${request.url}` +
                `\nContent-Type: ${request.options.headers['Content-Type']}\n\n${request.options.body}`;
        }
    }
}

/**
 * Initialises the form.
 *
 * @param {Number} userid id of the current user
 */
export const init = (userid) => {
    new SessionForm({
        key: `${Config.wwwroot}|${userid}`,
        fields: ['url', 'method', 'body'],
        examplePlaceholders: [
            {name: '<SESSKEY>', auto: 'sesskey'},
            {name: '<USERID>', auto: 'userid'},
        ],
        currentValues: {sesskey: Config.sesskey, userid: `${userid}`},
    }).init();
};
