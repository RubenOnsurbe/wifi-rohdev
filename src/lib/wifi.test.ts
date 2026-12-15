import { describe, it, expect } from 'vitest';
import {
	buildWifiString,
	byteLength,
	escapeWifiValue,
	validatePassword,
	validateSsid,
	validateWepKey,
	validateWpaPassword,
} from './wifi';

describe('buildWifiString', () => {
	it('genera el texto WPA estándar', () => {
		expect(
			buildWifiString({ ssid: 'MiCasa', security: 'wpa', password: 'clave1234', hidden: false }),
		).toBe('WIFI:T:WPA;S:MiCasa;P:clave1234;H:false;;');
	});

	it('usa T:WPA también para WPA2 y WPA3 (mismo tipo en el QR)', () => {
		const text = buildWifiString({ ssid: 'Red', security: 'wpa', password: 'clave1234', hidden: false });
		expect(text).toContain('T:WPA;');
	});

	it('en red abierta usa T:nopass y omite P:', () => {
		const text = buildWifiString({ ssid: 'Invitados', security: 'nopass', password: '', hidden: false });
		expect(text).toBe('WIFI:T:nopass;S:Invitados;H:false;;');
		expect(text).not.toContain('P:');
	});

	it('en red abierta ignora cualquier contraseña escrita', () => {
		const text = buildWifiString({ ssid: 'Abierta', security: 'nopass', password: 'sobra', hidden: false });
		expect(text).not.toContain('P:');
		expect(text).not.toContain('sobra');
	});

	it('en red oculta añade H:true', () => {
		expect(
			buildWifiString({ ssid: 'Oculta', security: 'wpa', password: 'clave1234', hidden: true }),
		).toBe('WIFI:T:WPA;S:Oculta;P:clave1234;H:true;;');
	});

	it('usa T:WEP para redes WEP', () => {
		expect(
			buildWifiString({ ssid: 'Vieja', security: 'wep', password: 'abcde', hidden: false }),
		).toBe('WIFI:T:WEP;S:Vieja;P:abcde;H:false;;');
	});

	it('escapa \\ ; , : y " en el SSID', () => {
		const text = buildWifiString({
			ssid: 'Casa\\;1,2:3"4',
			security: 'nopass',
			password: '',
			hidden: false,
		});
		expect(text).toBe(String.raw`WIFI:T:nopass;S:Casa\\\;1\,2\:3\"4;H:false;;`);
	});

	it('escapa \\ ; , : y " en la contraseña', () => {
		const text = buildWifiString({
			ssid: 'Red',
			security: 'wpa',
			password: 'ab;cd,ef:gh"ij\\',
			hidden: false,
		});
		expect(text).toBe(String.raw`WIFI:T:WPA;S:Red;P:ab\;cd\,ef\:gh\"ij\\;H:false;;`);
	});

	it('conserva tildes y emojis sin escapar', () => {
		const text = buildWifiString({ ssid: 'Café ñandú 📶', security: 'nopass', password: '', hidden: false });
		expect(text).toBe('WIFI:T:nopass;S:Café ñandú 📶;H:false;;');
	});
});

describe('escapeWifiValue', () => {
	it('no cambia texto sin caracteres especiales', () => {
		expect(escapeWifiValue('MiCasa 5G')).toBe('MiCasa 5G');
	});

	it('antepone \\ a cada carácter especial', () => {
		expect(escapeWifiValue(';,:"\\')).toBe(String.raw`\;\,\:\"\\`);
	});
});

describe('validateSsid', () => {
	it('rechaza un SSID vacío', () => {
		expect(validateSsid('').valid).toBe(false);
	});

	it('acepta un SSID de 1 byte', () => {
		expect(validateSsid('a').valid).toBe(true);
	});

	it('mide en bytes UTF-8: 16 eñes (32 bytes) son válidas', () => {
		expect(byteLength('ñ'.repeat(16))).toBe(32);
		expect(validateSsid('ñ'.repeat(16)).valid).toBe(true);
	});

	it('mide en bytes UTF-8: 17 eñes (34 bytes) no lo son', () => {
		expect(validateSsid('ñ'.repeat(17)).valid).toBe(false);
	});

	it('cuenta cada emoji como 4 bytes: 8 son válidos, 9 no', () => {
		expect(validateSsid('📶'.repeat(8)).valid).toBe(true);
		expect(validateSsid('📶'.repeat(9)).valid).toBe(false);
	});

	it('acepta 32 caracteres ASCII', () => {
		expect(validateSsid('a'.repeat(32)).valid).toBe(true);
		expect(validateSsid('a'.repeat(33)).valid).toBe(false);
	});
});

describe('validateWpaPassword', () => {
	it('rechaza menos de 8 caracteres', () => {
		expect(validateWpaPassword('a'.repeat(7)).valid).toBe(false);
	});

	it('acepta exactamente 8 caracteres', () => {
		expect(validateWpaPassword('a'.repeat(8)).valid).toBe(true);
	});

	it('acepta exactamente 63 caracteres', () => {
		expect(validateWpaPassword('a'.repeat(63)).valid).toBe(true);
	});

	it('rechaza 64 caracteres que no son hexadecimales', () => {
		expect(validateWpaPassword('g'.repeat(64)).valid).toBe(false);
	});

	it('acepta exactamente 64 caracteres hexadecimales', () => {
		expect(validateWpaPassword('0123456789abcdef'.repeat(4)).valid).toBe(true);
		expect(validateWpaPassword('F'.repeat(64)).valid).toBe(true);
	});

	it('cuenta caracteres, no bytes, en la contraseña', () => {
		expect(validateWpaPassword('ñññññññño').valid).toBe(true); // 9 caracteres
	});
});

describe('validateWepKey', () => {
	it('acepta 5 y 13 caracteres', () => {
		expect(validateWepKey('abcde').valid).toBe(true);
		expect(validateWepKey('abcdefghijklm').valid).toBe(true);
	});

	it('acepta 10 y 26 hexadecimales', () => {
		expect(validateWepKey('0123456789').valid).toBe(true);
		expect(validateWepKey('0123456789abcdef0123456789').valid).toBe(true);
	});

	it('rechaza otras longitudes', () => {
		expect(validateWepKey('abcd').valid).toBe(false);
		expect(validateWepKey('abcdef').valid).toBe(false);
	});

	it('rechaza 10 caracteres que no son hexadecimales', () => {
		expect(validateWepKey('abcdefghij_').valid).toBe(false);
	});
});

describe('validatePassword', () => {
	it('en red abierta no exige contraseña', () => {
		expect(validatePassword('nopass', '').valid).toBe(true);
	});

	it('delega en la validación WPA', () => {
		expect(validatePassword('wpa', 'corta').valid).toBe(false);
	});

	it('delega en la validación WEP', () => {
		expect(validatePassword('wep', 'abcde').valid).toBe(true);
	});
});
