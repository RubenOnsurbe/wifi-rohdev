/**
 * Validación y construcción del texto WIFI: para códigos QR.
 *
 * Funciones puras: no tocan el DOM, no guardan nada y no registran datos.
 * El SSID y la contraseña nunca salen de aquí hacia la red ni hacia el almacenamiento.
 */

export type Security = 'wpa' | 'wep' | 'nopass';

export interface WifiData {
	ssid: string;
	security: Security;
	password: string;
	hidden: boolean;
}

export type ValidationResult = { valid: true } | { valid: false; message: string };

/** Límite del SSID en bytes UTF-8 (no en caracteres). */
export const SSID_MAX_BYTES = 32;

const VALID: ValidationResult = { valid: true };
const invalid = (message: string): ValidationResult => ({ valid: false, message });

const encoder = new TextEncoder();
const HEX = /^[0-9a-fA-F]+$/;

/** Bytes UTF-8 de un texto. Los acentos ocupan 2 y los emojis 4. */
export function byteLength(text: string): number {
	return encoder.encode(text).length;
}

/** Caracteres reales (puntos de código), no unidades UTF-16. */
function charLength(text: string): number {
	return Array.from(text).length;
}

/**
 * Escapa los caracteres especiales del formato WIFI: con \ delante.
 * Caracteres: \ ; , : "
 */
export function escapeWifiValue(value: string): string {
	return value.replace(/[\\;,:"]/g, (char) => '\\' + char);
}

/** SSID: obligatorio y de 1 a 32 bytes UTF-8. */
export function validateSsid(ssid: string): ValidationResult {
	if (ssid.length === 0) {
		return invalid('Escribe el nombre de la red.');
	}
	if (byteLength(ssid) > SSID_MAX_BYTES) {
		return invalid(
			'El nombre de la red no puede superar 32 bytes. Las tildes y los emojis ocupan más de un byte.',
		);
	}
	return VALID;
}

/** WPA/WPA2/WPA3: 8 a 63 caracteres, o exactamente 64 hexadecimales. */
export function validateWpaPassword(password: string): ValidationResult {
	if (password.length === 64 && HEX.test(password)) {
		return VALID;
	}
	const length = charLength(password);
	if (length < 8) {
		return invalid('La contraseña WPA debe tener al menos 8 caracteres.');
	}
	if (length > 63) {
		return invalid(
			'La contraseña WPA debe tener entre 8 y 63 caracteres, o exactamente 64 hexadecimales.',
		);
	}
	return VALID;
}

/** WEP: 5 o 13 caracteres, o 10 o 26 hexadecimales. */
export function validateWepKey(key: string): ValidationResult {
	const length = charLength(key);
	if ((length === 10 || length === 26) && HEX.test(key)) {
		return VALID;
	}
	if (length === 5 || length === 13) {
		return VALID;
	}
	return invalid('La clave WEP debe tener 5 o 13 caracteres, o 10 o 26 hexadecimales.');
}

/** Valida la contraseña según el tipo de seguridad. Sin contraseña siempre es válida. */
export function validatePassword(security: Security, password: string): ValidationResult {
	switch (security) {
		case 'nopass':
			return VALID;
		case 'wep':
			return validateWepKey(password);
		case 'wpa':
			return validateWpaPassword(password);
	}
}

/**
 * Texto del código QR en el formato estándar:
 *   WIFI:T:<WPA|WEP|nopass>;S:<ssid>;P:<contraseña>;H:<true|false>;;
 * Con nopass se omite P:. WPA, WPA2 y WPA3 se codifican como T:WPA.
 */
export function buildWifiString({ ssid, security, password, hidden }: WifiData): string {
	const type = security === 'nopass' ? 'nopass' : security === 'wep' ? 'WEP' : 'WPA';
	const parts = [`T:${type}`, `S:${escapeWifiValue(ssid)}`];
	if (security !== 'nopass') {
		parts.push(`P:${escapeWifiValue(password)}`);
	}
	parts.push(`H:${hidden ? 'true' : 'false'}`);
	return `WIFI:${parts.join(';')};;`;
}

/**
 * Estado que el formulario publica en el evento 'wifi:change' para la tarjeta.
 * `text` es null cuando los datos no son válidos. Solo vive en memoria.
 */
export interface WifiChangeDetail {
	ssid: string;
	password: string;
	security: Security;
	hidden: boolean;
	text: string | null;
	cleared: boolean;
}
