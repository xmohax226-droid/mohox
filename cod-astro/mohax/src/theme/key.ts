/**
 * Who this theme is. The key is permanent: the platform stores every
 * merchant's text edits, settings and page documents under it, so renaming it
 * after a store has edited the theme loses those edits. The version follows
 * package.json; a change that breaks what merchants saved needs a new major.
 *
 * This module imports nothing, so the client factory can read the key
 * without loading the theme's sections.
 */
export const THEME_KEY = "mohax";
export const THEME_VERSION = "0.1.0";
