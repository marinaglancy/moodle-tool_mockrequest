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
 * @module     tool_mockrequest/webservice
 * @copyright  Marina Glancy
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Config from 'core/config';
import 'core/copy_to_clipboard';
import Autocomplete from 'core/form-autocomplete';
import ModalEvents from 'core/modal_events';
import ModalSaveCancel from 'core/modal_save_cancel';
import {getString} from 'core/str';
import JSON5 from 'tool_mockrequest/local/json5';
import {MockForm, SELECTORS, parseJson5, substitute} from 'tool_mockrequest/local/mockform';

const SERVERPATH = '/webservice/rest/server.php?moodlewsrestformat=json';

const WSSELECTORS = {
    CREATETOKEN: '[data-action="createtoken"]',
    FUNCTIONDOC: '[data-region="functiondoc"]',
    IMPORTCURL: '[data-action="importcurl"]',
    REQUESTVALUES: '[data-region="requestvalues"]',
    TOKENMESSAGE: '[data-region="tokenmessage"]',
    TOKENMESSAGETEMPLATE: '[data-region="tokenmessagetemplate"]',
    TOKENMESSAGETEXT: '[data-region="tokenmessagetext"]',
    TOKENUSER: '#tool_mockrequest_tokenuser',
};

/**
 * Puts quotes around the placeholders that are not inside a string, so that JSON5 can parse the text.
 *
 * All parameters are sent as strings, so a placeholder means the same inside and outside a string.
 *
 * @param {String} text
 * @returns {String}
 */
const quotePlaceholders = (text) => {
    const placeholder = /<[A-Z][A-Z0-9_]*>/y;
    let result = '';
    let quote = null;
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (quote !== null) {
            result += char;
            if (char === '\\') {
                result += text[++i] ?? '';
            } else if (char === quote) {
                quote = null;
            }
        } else if (char === '"' || char === "'") {
            quote = char;
            result += char;
        } else if (text.startsWith('//', i) || text.startsWith('/*', i)) {
            const end = text.startsWith('//', i) ? text.indexOf('\n', i) : text.indexOf('*/', i + 2) + 1;
            const last = end > 0 ? end : text.length - 1;
            result += text.slice(i, last + 1);
            i = last;
        } else {
            placeholder.lastIndex = i;
            const match = placeholder.exec(text);
            if (match) {
                result += `'${match[0]}'`;
                i += match[0].length - 1;
            } else {
                result += char;
            }
        }
    }
    return result;
};

/**
 * Converts a value into REST parameters, for example {a: [{b: 1}]} into a[0][b]=1.
 *
 * @param {*} value
 * @param {String} name name of the value, empty for the top level object
 * @param {Array} pairs list of [name, value] where the parameters are added
 * @returns {Array} pairs
 */
const flatten = (value, name, pairs = []) => {
    if (value === null) {
        return pairs;
    } else if (Array.isArray(value)) {
        value.forEach((item, index) => flatten(item, `${name}[${index}]`, pairs));
    } else if (typeof value === 'object') {
        Object.entries(value).forEach(([key, item]) => flatten(item, name === '' ? key : `${name}[${key}]`, pairs));
    } else if (typeof value === 'boolean') {
        pairs.push([name, value ? '1' : '0']);
    } else {
        pairs.push([name, `${value}`]);
    }
    return pairs;
};

/**
 * Converts REST parameters into an object, the reverse of flatten().
 *
 * @param {Array} pairs list of [name, value]
 * @returns {Object}
 */
const unflatten = (pairs) => {
    const root = {};
    pairs.forEach(([name, value]) => {
        const match = /^([^[\]]+)((?:\[[^[\]]*\])*)$/.exec(name);
        const path = match ? [match[1], ...[...match[2].matchAll(/\[([^[\]]*)\]/g)].map((part) => part[1])] : [name];
        let node = root;
        path.forEach((key, index) => {
            key = key === '' ? `${Object.keys(node).length}` : key;
            if (index === path.length - 1) {
                node[key] = /^(0|-?[1-9]\d{0,14})$/.test(value) ? Number(value) : value;
            } else {
                if (typeof node[key] !== 'object') {
                    node[key] = {};
                }
                node = node[key];
            }
        });
    });
    const toArrays = (value) => {
        if (typeof value !== 'object') {
            return value;
        }
        const keys = Object.keys(value);
        const converted = Object.fromEntries(keys.map((key) => [key, toArrays(value[key])]));
        return keys.length && keys.every((key, index) => key === `${index}`) ? Object.values(converted) : converted;
    };
    return Object.fromEntries(Object.entries(root).map(([key, value]) => [key, toArrays(value)]));
};

/**
 * Decodes a URL-encoded name or value.
 *
 * @param {String} text
 * @returns {String}
 */
const decode = (text) => {
    const decoded = text.replace(/\+/g, ' ');
    try {
        return decodeURIComponent(decoded);
    } catch (e) {
        return decoded;
    }
};

/**
 * URL-encodes a name or a value, keeping the characters that are readable and safe in a double-quoted shell argument.
 *
 * Placeholders stay as they are.
 *
 * @param {String} text
 * @returns {String}
 */
const encode = (text) => text.replace(/[^\w\-.~*()/:,;@[\]'<>]/gu, (char) => {
    try {
        return char === ' ' ? '+' : encodeURIComponent(char);
    } catch (e) {
        return '%EF%BF%BD';
    }
});

/**
 * URL-encodes the parameters.
 *
 * @param {Array} pairs list of [name, value]
 * @param {String} separator
 * @returns {String}
 */
const encodePairs = (pairs, separator = '&') => pairs.map(([name, value]) => `${encode(name)}=${encode(value)}`).join(separator);

/**
 * Parses parameters written as name=value, one per line or joined with &.
 *
 * @param {String} text
 * @returns {Array} list of [name, value]
 */
const parsePlain = (text) => text.split(/[\n&]/).map((pair) => pair.trim()).filter((pair) => pair !== '').map((pair) => {
    const index = pair.indexOf('=');
    return index < 0 ? [decode(pair), ''] : [decode(pair.slice(0, index)), decode(pair.slice(index + 1))];
});

/**
 * Parses the parameters, keeping the placeholders.
 *
 * @param {String} format 'json5' or 'plain'
 * @param {String} text
 * @returns {Object} either {pairs} with the list of [name, value], or {error} with the string identifier of the error
 */
const parseParams = (format, text) => {
    if (format === 'plain') {
        return {pairs: parsePlain(text)};
    }
    const parsed = parseJson5(quotePlaceholders(text));
    if (parsed.error !== undefined) {
        return {error: 'errorjson'};
    }
    if (parsed.value === undefined) {
        return {pairs: []};
    }
    if (typeof parsed.value !== 'object' || parsed.value === null || Array.isArray(parsed.value)) {
        return {error: 'errorparams'};
    }
    return {pairs: flatten(parsed.value, '')};
};

/**
 * Writes the parameters in the format.
 *
 * @param {String} format 'json5' or 'plain'
 * @param {Array} pairs list of [name, value]
 * @returns {String}
 */
const formatParams = (format, pairs) => {
    if (format === 'plain') {
        return encodePairs(pairs, '\n');
    }
    return JSON5.stringify(unflatten(pairs), null, 2);
};

/**
 * Reads a quoted part of a shell command.
 *
 * @param {String} command
 * @param {Number} start position of the opening quote
 * @returns {Array} [text without the quotes, position of the closing quote]
 */
const readQuoted = (command, start) => {
    const quote = command[start];
    let text = '';
    let i = start + 1;
    for (; i < command.length && command[i] !== quote; i++) {
        if (quote === '"' && command[i] === '\\' && '"\\$`\n'.includes(command[i + 1])) {
            i++;
            text += command[i] === '\n' ? '' : command[i];
        } else {
            text += command[i];
        }
    }
    return [text, i];
};

/**
 * Splits a shell command into arguments, removing the quotes.
 *
 * @param {String} command
 * @returns {Array}
 */
const shellSplit = (command) => {
    const args = [];
    let current = null;
    for (let i = 0; i < command.length; i++) {
        const char = command[i];
        if (char === '\\' && command[i + 1] === '\n') {
            i++;
        } else if (/\s/.test(char)) {
            if (current !== null) {
                args.push(current);
                current = null;
            }
        } else if (char === "'" || char === '"') {
            const [text, end] = readQuoted(command, i);
            current = (current ?? '') + text;
            i = end;
        } else if (char === '\\') {
            current = (current ?? '') + (command[++i] ?? '');
        } else {
            current = (current ?? '') + char;
        }
    }
    if (current !== null) {
        args.push(current);
    }
    return args;
};

/**
 * Extracts the function and the parameters from a curl command.
 *
 * @param {String} command
 * @returns {Object|null} {wsfunction, pairs}, or null if the command has no parameters
 */
const parseCurl = (command) => {
    const dataoptions = ['-d', '--data', '--data-raw', '--data-binary', '--data-ascii'];
    const valueoptions = ['-X', '--request', '-H', '--header', '-o', '--output', '-u', '--user', '-A', '--user-agent',
        '-e', '--referer', '-b', '--cookie', '-c', '--cookie-jar', '-F', '--form', '-w', '--write-out', '-m', '--max-time',
        '--connect-timeout', '-x', '--proxy', '--resolve'];
    const args = shellSplit(command.trim());
    const data = [];
    let url = null;
    for (let i = args[0] === 'curl' ? 1 : 0; i < args.length; i++) {
        const arg = args[i];
        if (dataoptions.includes(arg)) {
            data.push(args[++i] ?? '');
        } else if (arg === '--data-urlencode') {
            const value = args[++i] ?? '';
            const index = value.indexOf('=');
            data.push(index < 0 ? encode(value) : value.slice(0, index + 1) + encode(value.slice(index + 1)));
        } else if (arg === '--url') {
            url = args[++i] ?? null;
        } else if (valueoptions.includes(arg)) {
            i++;
        } else if (!arg.startsWith('-')) {
            url = url ?? arg;
        }
    }

    let pairs = parsePlain(data.join('&'));
    if (url !== null) {
        try {
            pairs = pairs.concat([...new URL(url, Config.wwwroot + '/').searchParams.entries()]);
        } catch (e) {
            // Not a URL, there are no parameters in it.
        }
    }
    const wsfunction = pairs.findLast(([name]) => name === 'wsfunction')?.[1] ?? null;
    pairs = pairs.filter(([name]) => name !== 'wsfunction' && name !== 'moodlewsrestformat');
    return (pairs.length || wsfunction !== null) ? {wsfunction, pairs} : null;
};

/**
 * Returns the curl command that sends the request.
 *
 * @param {String} body URL-encoded parameters
 * @returns {String}
 */
const curlCommand = (body) => `curl -d "${body}" "${Config.wwwroot}${SERVERPATH}"`;

/**
 * The form of the Web service tab.
 */
class WebserviceForm extends MockForm {
    getTemplateText() {
        return this.form.elements.function.value + '\n' + this.form.elements.params.value;
    }

    getBodyError() {
        if (this.form.elements.format.value !== 'json5') {
            return null;
        }
        return parseJson5(quotePlaceholders(this.form.elements.params.value)).error ?? null;
    }

    /**
     * Shows the hint for the selected format and points the documentation link to the function.
     */
    updateState() {
        const format = this.form.elements.format.value;
        this.form.querySelectorAll(SELECTORS.BODYHINT)
            .forEach((hint) => hint.classList.toggle('d-none', hint.dataset.format !== format));

        const wsfunction = this.form.elements.function.value.trim();
        const link = this.form.querySelector(WSSELECTORS.FUNCTIONDOC);
        link.classList.toggle('invisible', !/^\w+$/.test(wsfunction));
        link.href = `${link.dataset.baseurl}?name=${encodeURIComponent(wsfunction)}`;
    }

    prepareRequest() {
        const parsed = parseParams(this.form.elements.format.value, this.form.elements.params.value);
        if (parsed.error) {
            return parsed;
        }
        const pairs = parsed.pairs;
        const wsfunction = this.form.elements.function.value.trim();
        pairs.splice(pairs.findIndex(([name]) => name === 'wstoken') + 1, 0, ['wsfunction', wsfunction]);
        const placeholders = this.getPlaceholders();
        const body = encodePairs(pairs.map((pair) => pair.map((text) => substitute(text, placeholders))));
        return {
            url: Config.wwwroot + SERVERPATH,
            options: {
                method: 'POST',
                credentials: 'omit',
                headers: {'Content-Type': 'application/x-www-form-urlencoded'},
                body,
            },
            curl: curlCommand(encodePairs(pairs)),
            curlValues: curlCommand(body),
        };
    }

    showRequest(request, region) {
        region.textContent = request.curl;
        document.querySelector(WSSELECTORS.REQUESTVALUES).textContent = request.curlValues;
    }

    /**
     * Rewrites the parameters in the other format, unless they can not be parsed.
     *
     * @param {String} format the new format
     */
    convertParams(format) {
        const params = this.form.elements.params;
        const parsed = parseParams(format === 'json5' ? 'plain' : 'json5', params.value);
        if (!parsed.error && params.value.trim() !== '') {
            params.value = formatParams(format, parsed.pairs);
        }
    }

    /**
     * Asks for a curl command and fills the function and the parameters from it.
     */
    async importCurl() {
        const textarea = document.createElement('textarea');
        textarea.className = 'form-control font-monospace';
        textarea.rows = 8;
        textarea.spellcheck = false;
        textarea.setAttribute('aria-label', await getString('importcurl', 'tool_mockrequest'));

        const modal = await ModalSaveCancel.create({
            title: getString('importcurl', 'tool_mockrequest'),
            buttons: {save: getString('import')},
            large: true,
            removeOnClose: true,
        });
        modal.getBody()[0].replaceChildren(textarea);
        modal.getRoot().on(ModalEvents.shown, () => textarea.focus());
        modal.getRoot().on(ModalEvents.save, async() => {
            const parsed = parseCurl(textarea.value);
            if (!parsed) {
                this.showError(await getString('errorcurl', 'tool_mockrequest'));
                return;
            }
            this.showError(null);
            if (parsed.wsfunction !== null) {
                this.form.elements.function.value = parsed.wsfunction;
            }
            this.form.elements.params.value = formatParams(this.form.elements.format.value, parsed.pairs);
            this.refresh();
        });
        modal.show();
    }

    /**
     * Creates a token for the selected user and puts it into <TOKEN>, without reloading the page.
     *
     * @param {HTMLButtonElement} button
     */
    async createToken(button) {
        const body = new URLSearchParams({
            sesskey: Config.sesskey,
            userid: document.querySelector(WSSELECTORS.TOKENUSER).value || '0',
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
     * Shows the result of the token creation under the token row.
     *
     * @param {String|null} html success message
     * @param {String|null} error error message, as text
     */
    showTokenMessage(html, error) {
        const alert = document.querySelector(WSSELECTORS.TOKENMESSAGETEMPLATE).content.firstElementChild.cloneNode(true);
        const text = alert.querySelector(WSSELECTORS.TOKENMESSAGETEXT);
        if (error === null) {
            alert.classList.add('alert-success');
            text.innerHTML = html;
        } else {
            alert.classList.add('alert-danger');
            text.textContent = error;
        }
        document.querySelector(WSSELECTORS.TOKENMESSAGE).replaceChildren(alert);
    }

    /**
     * Sets up the event listeners and restores the saved values.
     */
    async init() {
        this.form.querySelectorAll('[name="format"]').forEach((radio) => {
            radio.addEventListener('change', () => this.convertParams(radio.value));
        });
        this.form.addEventListener('click', (e) => {
            if (e.target.closest(WSSELECTORS.IMPORTCURL)) {
                e.preventDefault();
                this.importCurl();
            } else if (e.target.closest(WSSELECTORS.CREATETOKEN)) {
                this.createToken(e.target.closest(WSSELECTORS.CREATETOKEN));
            }
        });
        if (document.querySelector(WSSELECTORS.TOKENUSER)) {
            Autocomplete.enhanceField(WSSELECTORS.TOKENUSER, false, 'core_user/form_user_selector', getString('search'),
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
