const key = 'haven.session';
export const getToken = () => localStorage.getItem(key);
export const clearToken = () => localStorage.removeItem(key);
export const saveToken = (value: string) => localStorage.setItem(key, value);
export const sessionKey = key;
