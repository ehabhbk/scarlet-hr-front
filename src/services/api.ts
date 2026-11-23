import axios, { AxiosInstance, AxiosRequestConfig } from "axios";

const API_HOST = "http://server1/scarlet-hr-app/public";

const api: AxiosInstance = axios.create({
  baseURL: `${API_HOST}/api`,
  headers: { "Accept": "application/json" },
});

export const API_BASE = `${API_HOST}/api`;
export const STORAGE_URL = `${API_HOST}/storage`;

export function getStorageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  if (path.startsWith('/storage') || path.startsWith('storage')) {
    return `${STORAGE_URL}/${path.replace(/^\/storage\//, '')}`;
  }
  return `${STORAGE_URL}/${path}`;
}

export function getFullUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return `${API_BASE}${path}`;
}

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// عند 401 نتحقق أولاً من صحة التوكن عبر /me قبل تسجيل الخروج،
// حتى لا يحدث خروج تلقائي بسبب 401 عابر من أحد الطلبات.
let recheckingSession = false;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    const url: string = error?.config?.url || '';
    const onLoginPage = window.location.pathname.endsWith("/login");

    if (status === 401 && !url.includes('/login') && !onLoginPage) {
      const token = localStorage.getItem("token");

      if (!token) {
        window.location.assign("/login");
        return Promise.reject(error);
      }

      if (!recheckingSession) {
        recheckingSession = true;
        try {
          // استدعاء خام بدون interceptor لتجنب العودية
          const check = await axios.get(`${API_BASE}/me`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (check.status === 200) {
            // التوكن سليم؛ تجاهل هذا الـ 401 ولا تسجّل خروج المستخدم
            recheckingSession = false;
            return Promise.reject(error);
          }
        } catch (checkError) {
          // التوكن غير صالح فعلاً
        }
        recheckingSession = false;

        localStorage.removeItem("token");
        localStorage.removeItem("permissions");
        localStorage.removeItem("username");
        localStorage.removeItem("avatar");
        window.location.assign("/login");
      }
    }

    return Promise.reject(error);
  }
);

export async function downloadBlob(url: string, options: RequestInit = {}): Promise<Blob> {
  const token = localStorage.getItem("token");
  const response = await fetch(getFullUrl(url) || url, {
    ...options,
    headers: {
      ...options.headers,
      'Authorization': token ? `Bearer ${token}` : '',
      ...(options.headers?.['Content-Type'] ? {} : { 'Accept': 'application/pdf,application/json,*/*' }),
    },
  });
  
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  
  return response.blob();
}

export default api;
