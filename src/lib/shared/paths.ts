/** Tam eşleşen yollar */
export const OPEN_ABSOLUTE_PATHS = ['/', '/sign-in'];

/** Bu önekle başlayarak eşleşen yollar */
export const OPEN_PREFIX_PATHS = ['/sign-in/'];

export const isOpenPath = (path: string) =>
	OPEN_ABSOLUTE_PATHS.includes(path) || OPEN_PREFIX_PATHS.some((prefix) => path.startsWith(prefix));
