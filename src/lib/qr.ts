/**
 * Generación del código QR con qr-code-styling.
 *
 * Siempre negro sobre blanco, para que lo lea cualquier móvil.
 * Sin icono central, así que el nivel de corrección es 'M'.
 * Nunca registra el contenido ni lo envía a ningún sitio.
 */
import QRCodeStyling from 'qr-code-styling';

/** Tamaño en píxeles del QR generado. */
export const QR_SIZE = 240;

/** Crea el QR con el texto WIFI: indicado. No lo muestra todavía. */
export function createQr(data: string): QRCodeStyling {
	return new QRCodeStyling({
		type: 'canvas',
		width: QR_SIZE,
		height: QR_SIZE,
		data,
		margin: 12,
		qrOptions: { errorCorrectionLevel: 'M' },
		dotsOptions: { type: 'square', color: '#000000' },
		cornersSquareOptions: { type: 'square', color: '#000000' },
		cornersDotOptions: { type: 'square', color: '#000000' },
		backgroundOptions: { color: '#ffffff' },
	});
}

/**
 * Pinta el QR dentro de `target`, sustituyendo lo que hubiera antes.
 * Lanza un error si la generación falla; quien llama lo controla.
 */
export function renderQr(target: HTMLElement, data: string): void {
	target.replaceChildren();
	createQr(data).append(target);
}

/** Vacía el contenedor del QR. No queda ningún dato en el DOM. */
export function clearQr(target: HTMLElement): void {
	target.replaceChildren();
}
