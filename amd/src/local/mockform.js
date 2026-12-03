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
 * Base of the forms that compose a request: placeholders, remembered values, sending and showing the response.
 *
 * @module     tool_mockrequest/local/mockform
 * @copyright  Marina Glancy
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Modal from 'core/modal';
import {getString} from 'core/str';
import JSON5 from 'tool_mockrequest/local/json5';

const DBNAME = 'tool_mockrequest';
const DBSTORE = 'form';

const PLACEHOLDERREGEX = /<[A-Z][A-Z0-9_]*>/g;

const HTMLREGEX = /<\/?[a-z][^>]*>/i;

/** @var {WeakMap} htmlPreviews HTML strings from the response, by the link that previews them */
const htmlPreviews = new WeakMap();

export const SELECTORS = {
    FORM: '#tool_mockrequest_form',
    BODY: '[data-region="body"]',
    BODYHINT: '[data-region="bodyhint"]',
    BODYNOTE: '[data-region="bodynote"]',
    BODYERROR: '[data-region="bodyerror"]',
    ERROR: '[data-region="error"]',
    PLACEHOLDERS: '[data-region="placeholders"]',
    PLACEHOLDER: '[data-region="placeholder"]',
    PLACEHOLDERTEMPLATE: '[data-region="placeholdertemplate"]',
    ADDPLACEHOLDER: '[data-action="addplaceholder"]',
    REMOVEPLACEHOLDER: '[data-action="removeplaceholder"]',
    MISSING: '[data-region="missingplaceholders"]',
    MISSINGTEXT: '[data-region="missingtext"]',
    ADDMISSING: '[data-action="addmissing"]',
    RESETFORM: '[data-action="resetform"]',
    RESULT: '[data-region="tool_mockrequest_result"]',
    REQUEST: '[data-region="request"]',
    STATUS: '[data-region="status"]',
    OUTPUT: '[data-region="output"]',
    PREVIEWHTML: '[data-action="previewhtml"]',
};

/**
 * Parses the response as JSON.
 *
 * @param {String} text
 * @returns {*} parsed value, or undefined if the text is empty or not valid JSON
 */
const parseJson = (text) => {
    if (text.trim() === '') {
        return undefined;
    }
    try {
        return JSON.parse(text);
    } catch (e) {
        return undefined;
    }
};

/**
 * Parses text as JSON5.
 *
 * @param {String} text
 * @returns {Object} {value} with the parsed value (undefined for an empty text), or {error} with the parser message
 */
export const parseJson5 = (text) => {
    if (text.trim() === '') {
        return {value: undefined};
    }
    try {
        return {value: JSON5.parse(text)};
    } catch (e) {
        return {error: e.message.replace(/^JSON5: /, '')};
    }
};

/**
 * Replaces every placeholder in the text with its value.
 *
 * @param {String} text
 * @param {Array} placeholders list of {name, value}
 * @returns {String}
 */
export const substitute = (text, placeholders) => placeholders.reduce(
    (result, {name, value}) => (name === '' ? result : result.split(name).join(value)),
    text
);

/**
 * Wraps an IndexedDB request or transaction in a promise.
 *
 * @param {IDBRequest|IDBTransaction} request
 * @returns {Promise} resolved with the request result
 */
const dbPromise = (request) => new Promise((resolve, reject) => {
    if (request instanceof IDBTransaction) {
        request.oncomplete = () => resolve();
    } else {
        request.onsuccess = () => resolve(request.result);
    }
    request.onerror = () => reject(request.error);
});

/**
 * Opens the object store where the form values are kept.
 *
 * The values are kept in IndexedDB because Moodle clears the local storage on every login.
 *
 * @param {String} mode 'readonly' or 'readwrite'
 * @returns {Promise<IDBObjectStore>}
 */
const openStore = async(mode) => {
    const request = window.indexedDB.open(DBNAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(DBSTORE);
    const db = await dbPromise(request);
    return db.transaction(DBSTORE, mode).objectStore(DBSTORE);
};

/**
 * Renders a JSON value indented like JSON.stringify(value, null, 2), with the keys in bold.
 *
 * The key of a string that contains HTML tags is a link that opens a preview of the HTML.
 *
 * @param {*} value
 * @param {String} indent indentation of the current line
 * @param {String} path path to the value, shown in the preview
 * @returns {DocumentFragment}
 */
const renderJson = (value, indent = '', path = '') => {
    const fragment = document.createDocumentFragment();
    const isArray = Array.isArray(value);
    if (value === null || typeof value !== 'object') {
        fragment.append(JSON.stringify(value));
        return fragment;
    }
    const keys = isArray ? [...value.keys()] : Object.keys(value);
    const [open, close] = isArray ? ['[', ']'] : ['{', '}'];
    if (!keys.length) {
        fragment.append(open + close);
        return fragment;
    }
    fragment.append(open + '\n');
    keys.forEach((key, index) => {
        const item = value[key];
        let itemPath = `${path}[${key}]`;
        if (!isArray) {
            itemPath = path === '' ? key : `${path}.${key}`;
        }
        fragment.append(indent + '  ');
        if (!isArray) {
            const label = document.createElement('strong');
            label.textContent = JSON.stringify(key);
            if (typeof item === 'string' && HTMLREGEX.test(item)) {
                const link = document.createElement('a');
                link.href = '#';
                link.dataset.action = 'previewhtml';
                link.dataset.path = itemPath;
                link.append(label);
                htmlPreviews.set(link, item);
                fragment.append(link);
            } else {
                fragment.append(label);
            }
            fragment.append(': ');
        }
        fragment.append(renderJson(item, indent + '  ', itemPath));
        fragment.append(index < keys.length - 1 ? ',\n' : '\n');
    });
    fragment.append(indent + close);
    return fragment;
};

/**
 * Shows HTML from the response in a popup, in a sandboxed frame where scripts do not run.
 *
 * The frame loads the stylesheets of this page, so the HTML looks as it would on the site. It keeps the site's
 * origin so that the theme fonts load, which is safe only as long as the sandbox does not allow scripts.
 *
 * @param {String} path path to the value in the response
 * @param {String} html
 */
const previewHtml = async(path, html) => {
    const escape = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const styles = [...document.querySelectorAll('link[rel="stylesheet"]')]
        .map((link) => `<link rel="stylesheet" href="${escape(link.href)}">`)
        .join('');

    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-same-origin');
    frame.className = 'w-100 border rounded';
    frame.style.height = '70vh';
    frame.srcdoc = `<!DOCTYPE html><html><head><meta charset="utf-8">${styles}</head>` +
        `<body class="p-3">${html}</body></html>`;
    const pathElement = document.createElement('code');
    pathElement.className = 'd-block mb-2';
    pathElement.textContent = path;

    const modal = await Modal.create({
        title: getString('htmlpreview', 'tool_mockrequest'),
        large: true,
        removeOnClose: true,
    });
    modal.getBody()[0].replaceChildren(pathElement, frame);
    modal.show();
};

/**
 * A form that composes a request, with placeholders, and shows the response.
 *
 * Subclasses define how the request is built from the form fields.
 */
export class MockForm {
    /**
     * Constructor.
     *
     * @param {Object} options
     * @param {String} options.key key of the saved values in the browser, one per form, site and user
     * @param {Array} options.fields names of the form fields that are saved
     * @param {Array} options.examplePlaceholders placeholders of a new form, list of {name, value, auto}
     * @param {Object} options.currentValues values of the current user that "auto" placeholders take
     */
    constructor({key, fields, examplePlaceholders, currentValues}) {
        this.form = document.querySelector(SELECTORS.FORM);
        this.key = key;
        this.fields = fields;
        this.examplePlaceholders = examplePlaceholders;
        this.currentValues = currentValues;
        this.missingSequence = 0;
    }

    /**
     * Returns the text where placeholders can be used.
     *
     * @returns {String}
     */
    getTemplateText() {
        return '';
    }

    /**
     * Returns the error to show under the body, if the body can not be parsed.
     *
     * @returns {String|null}
     */
    getBodyError() {
        return null;
    }

    /**
     * Shows and hides the parts of the form that depend on the field values.
     */
    updateState() {
        // Nothing depends on the field values by default.
    }

    /**
     * Builds the request from the form values.
     *
     * @returns {Object} either {url, options} with the fetch() arguments, or {error} with the string identifier of the error
     */
    prepareRequest() {
        throw new Error('Not implemented');
    }

    /**
     * Shows the request that was sent.
     *
     * @param {Object} request result of prepareRequest()
     * @param {HTMLElement} region
     */
    showRequest(request, region) {
        region.textContent = `${request.options.method} ${request.url}`;
    }

    /**
     * Returns the placeholders from the form.
     *
     * @returns {Array} list of {name, value, auto}
     */
    getPlaceholders() {
        return [...this.form.querySelectorAll(SELECTORS.PLACEHOLDER)].map((row) => ({
            name: row.querySelector('[data-field="name"]').value,
            value: row.querySelector('[data-field="value"]').value,
            auto: row.dataset.auto ?? null,
        }));
    }

    /**
     * Adds a placeholder row.
     *
     * A row with "auto" takes the current user's value (see currentValues) until its value is edited.
     *
     * @param {Object} placeholder
     * @param {String} [placeholder.name]
     * @param {String} [placeholder.value]
     * @param {String|null} [placeholder.auto] key in currentValues
     * @returns {HTMLElement} the new row
     */
    addPlaceholder({name = '', value = '', auto = null} = {}) {
        const row = this.form.querySelector(SELECTORS.PLACEHOLDERTEMPLATE).content.firstElementChild.cloneNode(true);
        row.querySelector('[data-field="name"]').value = `${name}`;
        row.querySelector('[data-field="value"]').value = `${value}`;
        if (Object.hasOwn(this.currentValues, auto)) {
            row.dataset.auto = auto;
            row.querySelector('[data-field="value"]').value = this.currentValues[auto];
        }
        this.form.querySelector(SELECTORS.PLACEHOLDERS).append(row);
        return row;
    }

    /**
     * Sets the value of a placeholder, adding it if it does not exist.
     *
     * @param {String} name
     * @param {String} value
     */
    setPlaceholder(name, value) {
        const row = [...this.form.querySelectorAll(SELECTORS.PLACEHOLDER)]
            .find((row) => row.querySelector('[data-field="name"]').value === name);
        if (!row) {
            this.addPlaceholder({name, value});
            return;
        }
        delete row.dataset.auto;
        row.querySelector('[data-field="value"]').value = value;
    }

    /**
     * Restores the form values and the placeholders that were saved in the browser, or adds the example placeholders.
     */
    async restoreValues() {
        let values = null;
        try {
            values = await dbPromise((await openStore('readonly')).get(this.key));
        } catch (e) {
            // IndexedDB is not available, the form starts with the defaults.
        }
        this.fields.forEach((name) => {
            const element = this.form.elements[name];
            const value = values?.[name];
            if (typeof value !== 'string') {
                return;
            }
            if (element.tagName === 'SELECT' && ![...element.options].some((option) => option.value === value)) {
                return;
            }
            element.value = value;
        });
        const placeholders = Array.isArray(values?.placeholders) ? values.placeholders : this.examplePlaceholders;
        placeholders.forEach((placeholder) => this.addPlaceholder(placeholder));
    }

    /**
     * Saves the form values and the placeholders of the current user in the browser.
     */
    async saveValues() {
        const values = Object.fromEntries(this.fields.map((name) => [name, this.form.elements[name].value]));
        values.placeholders = this.getPlaceholders();
        try {
            const store = await openStore('readwrite');
            store.put(values, this.key);
            await dbPromise(store.transaction);
        } catch (e) {
            // IndexedDB is not available, the values are simply not remembered.
        }
    }

    /**
     * Forgets the form values and the placeholders that were saved in the browser.
     */
    async clearValues() {
        try {
            const store = await openStore('readwrite');
            store.delete(this.key);
            await dbPromise(store.transaction);
        } catch (e) {
            // IndexedDB is not available, nothing was saved.
        }
    }

    /**
     * Shows the note under the body when the body can not be parsed.
     *
     * The note keeps its space when it is hidden, so the content below it does not move.
     */
    validateBody() {
        const error = this.getBodyError();
        this.form.querySelector(SELECTORS.BODYERROR).textContent = error ?? '';
        this.form.querySelector(SELECTORS.BODYNOTE).classList.toggle('invisible', error === null);
    }

    /**
     * Shows a note when the request uses placeholders that are not defined.
     */
    async updateMissingPlaceholders() {
        const sequence = ++this.missingSequence;
        const defined = new Set(this.getPlaceholders().map(({name}) => name));
        const missing = [...new Set(this.getTemplateText().match(PLACEHOLDERREGEX) ?? [])].filter((name) => !defined.has(name));

        const region = this.form.querySelector(SELECTORS.MISSING);
        region.dataset.missing = JSON.stringify(missing);
        if (!missing.length) {
            region.classList.add('d-none');
            return;
        }
        const message = await getString('missingplaceholders', 'tool_mockrequest', missing.join(', '));
        if (sequence === this.missingSequence) {
            region.querySelector(SELECTORS.MISSINGTEXT).textContent = message;
            region.classList.remove('d-none');
        }
    }

    /**
     * Adds the placeholders that the note about missing placeholders lists.
     */
    addMissingPlaceholders() {
        const missing = JSON.parse(this.form.querySelector(SELECTORS.MISSING).dataset.missing || '[]');
        const rows = missing.map((name) => this.addPlaceholder({name}));
        rows[0]?.querySelector('[data-field="value"]').focus();
    }

    /**
     * Updates the form and the notes about the body and the placeholders after a change.
     */
    refresh() {
        this.updateState();
        this.validateBody();
        this.updateMissingPlaceholders();
    }

    /**
     * Resets the fields and the placeholders to their defaults and forgets the saved values.
     */
    resetForm() {
        this.form.reset();
        this.form.querySelector(SELECTORS.PLACEHOLDERS).replaceChildren();
        this.examplePlaceholders.forEach((placeholder) => this.addPlaceholder(placeholder));
        this.showError(null);
        this.refresh();
        this.clearValues();
    }

    /**
     * Shows an error above the submit button, or hides it.
     *
     * @param {String|null} message
     */
    showError(message) {
        const region = this.form.querySelector(SELECTORS.ERROR);
        region.textContent = message ?? '';
        region.classList.toggle('d-none', !message);
    }

    /**
     * Shows the request that was sent and the response, formatting JSON.
     *
     * @param {Object} request
     * @param {Response} response
     * @param {String} text response body
     */
    showResult(request, response, text) {
        const region = document.querySelector(SELECTORS.RESULT);
        this.showRequest(request, region.querySelector(SELECTORS.REQUEST));

        let status = `${response.status} ${response.statusText}`;
        const contentType = response.headers.get('Content-Type');
        if (contentType) {
            status += `\nContent-Type: ${contentType}`;
        }
        if (response.redirected) {
            status += `\nRedirected to: ${response.url}`;
        }
        region.querySelector(SELECTORS.STATUS).textContent = status;

        const json = parseJson(text);
        const output = region.querySelector(SELECTORS.OUTPUT);
        if (json === undefined) {
            output.textContent = text;
        } else {
            output.replaceChildren(renderJson(json));
        }
        region.classList.remove('d-none');
    }

    /**
     * Sends the request and shows the response.
     */
    async send() {
        this.showError(null);
        const request = this.prepareRequest();
        if (request.error) {
            document.querySelector(SELECTORS.RESULT).classList.add('d-none');
            this.showError(await getString(request.error, 'tool_mockrequest'));
            return;
        }
        this.saveValues();

        const button = [...this.form.elements].find((element) => element.type === 'submit');
        button.disabled = true;
        try {
            const response = await fetch(request.url, request.options);
            this.showResult(request, response, await response.text());
        } catch (e) {
            this.showError(e.message);
        } finally {
            button.disabled = false;
        }
    }

    /**
     * Sets up the event listeners and restores the saved values.
     */
    async init() {
        this.form.addEventListener('input', (e) => {
            if (e.target.matches('[data-field="value"]')) {
                delete e.target.closest(SELECTORS.PLACEHOLDER).dataset.auto;
            }
            this.refresh();
        });
        this.form.addEventListener('change', () => this.refresh());
        this.form.addEventListener('click', (e) => {
            if (e.target.closest(SELECTORS.ADDPLACEHOLDER)) {
                this.addPlaceholder().querySelector('[data-field="name"]').focus();
            } else if (e.target.closest(SELECTORS.RESETFORM)) {
                e.preventDefault();
                this.resetForm();
            } else if (e.target.closest(SELECTORS.ADDMISSING)) {
                e.preventDefault();
                this.addMissingPlaceholders();
                this.refresh();
            } else if (e.target.closest(SELECTORS.REMOVEPLACEHOLDER)) {
                e.target.closest(SELECTORS.PLACEHOLDER).remove();
                this.refresh();
            }
        });
        this.form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.send();
        });
        document.querySelector(SELECTORS.RESULT).addEventListener('click', (e) => {
            const link = e.target.closest(SELECTORS.PREVIEWHTML);
            if (link) {
                e.preventDefault();
                previewHtml(link.dataset.path, htmlPreviews.get(link));
            }
        });

        await this.restoreValues();
        this.refresh();
    }
}
