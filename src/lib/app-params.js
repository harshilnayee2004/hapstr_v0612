import {
	hasExplicitLogout,
	clearStoredAccessTokens,
} from '@/lib/authSession';

import { consumeLoginHandoff } from '@/lib/loginHandoff';

const isNode = typeof window === 'undefined';
const windowObj = isNode ? { localStorage: new Map() } : window;
const storage = windowObj.localStorage;

const toSnakeCase = (str) => {
	return str.replace(/([A-Z])/g, '_$1').toLowerCase();
}

const getAppParamValue = (paramName, { defaultValue = undefined, removeFromUrl = false } = {}) => {
	if (isNode) {
		return defaultValue;
	}
	const storageKey = `base44_${toSnakeCase(paramName)}`;
	const urlParams = new URLSearchParams(window.location.search);
	const searchParam = urlParams.get(paramName);
	if (removeFromUrl) {
		urlParams.delete(paramName);
		const newUrl = `${window.location.pathname}${urlParams.toString() ? `?${urlParams.toString()}` : ""
			}${window.location.hash}`;
		window.history.replaceState({}, document.title, newUrl);
	}
	if (searchParam) {
		storage.setItem(storageKey, searchParam);
		return searchParam;
	}
	if (defaultValue) {
		storage.setItem(storageKey, defaultValue);
		return defaultValue;
	}
	const storedValue = storage.getItem(storageKey);
	if (storedValue) {
		return storedValue;
	}
	return null;
}

/**
 * Strip auth tokens from the URL + storage before the SDK client boots.
 * Must run before createClient() so getAccessToken() cannot re-save a JWT.
 */
function purgeAccessTokenFromBootstrap({ stripUrlToken }) {
	if (isNode) return;
	const urlParams = new URLSearchParams(window.location.search);
	let changed = false;

	clearStoredAccessTokens();
	storage.removeItem('base44_clear_access_token');

	if (urlParams.get('clear_access_token') === 'true') {
		urlParams.delete('clear_access_token');
		changed = true;
	}
	if (stripUrlToken && urlParams.has('access_token')) {
		urlParams.delete('access_token');
		changed = true;
	}
	if (changed) {
		const newUrl = `${window.location.pathname}${urlParams.toString() ? `?${urlParams.toString()}` : ''}${window.location.hash}`;
		window.history.replaceState({}, document.title, newUrl);
	}
}

const getAppParams = () => {
	if (!isNode) {
		const urlParams = new URLSearchParams(window.location.search);
		const clearFlag = urlParams.get('clear_access_token') === 'true';
		const explicitLogout = hasExplicitLogout();

		// After Sign out, refuse any JWT (URL or storage) until intentional login.
		// Base44 logout redirects often reattach access_token and drop clear_access_token.
		if (clearFlag || explicitLogout) {
			purgeAccessTokenFromBootstrap({ stripUrlToken: true });
		} else {
			// Clean up any previously stuck flag from older builds.
			storage.removeItem('base44_clear_access_token');
		}
	}

	const blockToken = !isNode && hasExplicitLogout();
	const handoffToken = !isNode ? consumeLoginHandoff() : null;
	const bootstrapToken = getAppParamValue("access_token", { removeFromUrl: true });
	const token = blockToken ? null : handoffToken || bootstrapToken;
	if (!isNode && token) {
		storage.setItem('base44_access_token', token);
		storage.setItem('token', token);
	}

	return {
		appId: getAppParamValue("app_id", { defaultValue: import.meta.env.VITE_BASE44_APP_ID }),
		token,
		fromUrl: getAppParamValue("from_url", { defaultValue: window.location.href }),
		functionsVersion: getAppParamValue("functions_version", { defaultValue: import.meta.env.VITE_BASE44_FUNCTIONS_VERSION }),
		appBaseUrl: getAppParamValue("app_base_url", { defaultValue: import.meta.env.VITE_BASE44_APP_BASE_URL }),
	}
}


export const appParams = {
	...getAppParams()
}