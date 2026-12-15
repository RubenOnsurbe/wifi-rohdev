/**
 * Datos estructurados WebApplication (schema.org).
 *
 * Se insertan con JavaScript externo porque la CSP no admite scripts en línea.
 * Google ejecuta JavaScript al indexar, así que los lee igualmente.
 */
export function injectJsonLd(): void {
	const data = {
		'@context': 'https://schema.org',
		'@type': 'WebApplication',
		name: 'Wifi QR',
		url: 'https://wifi.rohdev.es/',
		description:
			'Genera un código QR para conectarte a tu red wifi sin teclear la contraseña. Todo ocurre en tu navegador.',
		applicationCategory: 'UtilitiesApplication',
		operatingSystem: 'Cualquier navegador moderno',
		inLanguage: 'es',
		isAccessibleForFree: true,
		offers: {
			'@type': 'Offer',
			price: '0',
			priceCurrency: 'EUR',
		},
		author: {
			'@type': 'Person',
			name: 'Ruben Onsurbe',
			url: 'https://rohdev.es',
		},
	};

	const script = document.createElement('script');
	script.type = 'application/ld+json';
	script.textContent = JSON.stringify(data);
	document.head.append(script);
}
