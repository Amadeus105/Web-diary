import axios from "axios";
import { toast } from "../components/Toast";
import { waitForServer } from "./serverWake";
import { clearCache } from "./cache";

const BASE_URL = process.env.REACT_APP_API_URL || "http://127.0.0.1:8000";

const getToken = () => localStorage.getItem("token");
const authHeaders = () => ({ Authorization: `Bearer ${getToken()}` });

// Несколько запросов падают разом, а сообщение нужно одно
let lastOffline = 0;
const offlineToast = (msg) => {
  if (Date.now() - lastOffline < 5000) return;
  lastOffline = Date.now();
  toast.error(msg);
};

// ── Global error interceptor ──────────────────────────────────
axios.interceptors.response.use(
  res => res,
  async err => {
    const config = err?.config;
    // Чтение можно спокойно повторить, когда сервер проснётся. Запись не повторяем: она могла дойти
    if (!err?.response && err?.code !== "ERR_CANCELED" && config?.method === "get" && !config.retried) {
      const awake = await waitForServer(`${BASE_URL}/openapi.json`, () => toast.info("Сервер просыпается, это до минуты"));
      if (awake) return axios({ ...config, retried: true });
    }

    const status  = err?.response?.status;
    const detail  = err?.response?.data?.detail;

    // Фоновые запросы сами сообщают об ошибке
    if (err?.config?.silent && status !== 401) return Promise.reject(err);

    if (status === 401) {
      // Token expired or invalid → logout (but only if not already on login page)
      const onLoginPage = window.location.pathname === "/login";
      if (!onLoginPage) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        clearCache();
        toast.warning("Сессия истекла — войди снова");
        setTimeout(() => { window.location.href = "/login"; }, 1500);
      }
    } else if (status === 403) {
      toast.error("Нет доступа");
    } else if (status === 404) {
      // Silent — handled locally by each function
    } else if (status === 422) {
      const msg = Array.isArray(detail)
        ? detail[0]?.msg || "Неверные данные"
        : detail || "Неверные данные";
      toast.error(msg);
    } else if (status >= 500) {
      toast.error("Ошибка сервера — попробуй позже");
    } else if (!err.response) {
      offlineToast(config?.retried ? "Сервер ответил с ошибкой, попробуй позже" : "Нет соединения с сервером");
    }

    return Promise.reject(err);
  }
);

// Auth
export const register = async (username, password) => {
  const response = await axios.post(`${BASE_URL}/auth/register`, { username, password });
  return response.data;
};

export const login = async (username, password) => {
  const response = await axios.post(`${BASE_URL}/auth/login`, { username, password });
  return response.data;
};

// Items
export const getItems = async (type = null, limit = null, status = null) => {
  const params = {};
  if (type)   params.type   = type;
  if (limit)  params.limit  = limit;
  if (status) params.status = status;
  const response = await axios.get(`${BASE_URL}/items/`, { params, headers: authHeaders() });
  return response.data;
};

export const createItem = async (item) => {
  const response = await axios.post(`${BASE_URL}/items/`, item, { headers: authHeaders() });
  return response.data;
};

export const deleteItem = async (id) => {
  await axios.delete(`${BASE_URL}/items/${id}`, { headers: authHeaders() });
};

export const updateItem = async (id, item) => {
  const response = await axios.put(`${BASE_URL}/items/${id}`, item, { headers: authHeaders() });
  return response.data;
};

export const markItemComplete = async (id) => {
  const response = await axios.patch(`${BASE_URL}/items/${id}/complete`, {}, { headers: authHeaders() });
  return response.data;
};

// Suggestions
export const getSuggestions = async () => {
  const response = await axios.get(`${BASE_URL}/suggestions/`, { headers: authHeaders() });
  return response.data;
};

export const createSuggestion = async (suggestion) => {
  const response = await axios.post(`${BASE_URL}/suggestions/`, suggestion, { headers: authHeaders() });
  return response.data;
};

export const getAISuggestions = async (filterType) => {
  const response = await axios.post(
    `${BASE_URL}/suggestions/ai?filter_type=${filterType}`,
    {},
    { headers: authHeaders(), silent: true }
  );
  return response.data;
};

export const getPlot = async (title, mediaType, language) => {
  const response = await axios.post(
    `${BASE_URL}/suggestions/plot`,
    { title, media_type: mediaType, language },
    { headers: authHeaders(), silent: true }
  );
  return response.data;
};

// Admin
export const getAdminUsers = async () => {
  const response = await axios.get(`${BASE_URL}/admin/users`, { headers: authHeaders() });
  return response.data;
};

export const deleteAdminUser = async (id) => {
  await axios.delete(`${BASE_URL}/admin/users/${id}`, { headers: authHeaders() });
};

export const getAdminItems = async () => {
  const response = await axios.get(`${BASE_URL}/admin/items`, { headers: authHeaders() });
  return response.data;
};

export const deleteAdminItem = async (id) => {
  await axios.delete(`${BASE_URL}/admin/items/${id}`, { headers: authHeaders() });
};

export const getMe = async (token) => {
  const response = await axios.get(`${BASE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  return response.data;
};

export const searchBooks = async (query) => {
  const response = await axios.get(`${BASE_URL}/catalog/books`, {
    params: { q: query }, headers: authHeaders(), silent: true
  });
  return response.data;
};

export const searchGames = async (query) => {
  const response = await axios.get(`${BASE_URL}/catalog/games`, {
    params: { q: query }, headers: authHeaders(), silent: true
  });
  return response.data;
};

export const searchMovies = async (query) => {
  const response = await axios.get(`${BASE_URL}/catalog/movies`, {
    params: { q: query }, headers: authHeaders(), silent: true
  });
  return response.data;
};

export const searchCartoons = async (query) => {
  const response = await axios.get(`${BASE_URL}/catalog/cartoons`, {
    params: { q: query }, headers: authHeaders(), silent: true
  });
  return response.data;
};

export const searchAnime = async (query) => {
  const response = await axios.get(`${BASE_URL}/catalog/anime`, {
    params: { q: query }, headers: authHeaders(), silent: true
  });
  return response.data;
};

export const toggleItemHidden = async (id) => {
  const response = await axios.patch(`${BASE_URL}/items/${id}/toggle-hidden`, {}, { headers: authHeaders() });
  return response.data;
};

export const setHiddenCategories = async (categories) => {
  const response = await axios.patch(`${BASE_URL}/profile/hidden-categories`, { categories }, { headers: authHeaders() });
  return response.data;
};

export const setProfilePrivacy = async (isPrivate) => {
  const response = await axios.patch(`${BASE_URL}/profile/privacy`, { is_private: isPrivate }, { headers: authHeaders() });
  return response.data;
};

export const getSongs = async (listType, year = null) => {
  const params = { list_type: listType };
  if (year) params.year = year;
  const response = await axios.get(`${BASE_URL}/music/`, { params, headers: authHeaders() });
  return response.data;
};

export const createSong = async (song) => {
  const response = await axios.post(`${BASE_URL}/music/`, song, { headers: authHeaders() });
  return response.data;
};

export const deleteSong = async (id) => {
  await axios.delete(`${BASE_URL}/music/${id}`, { headers: authHeaders() });
};

export const getProfile = async () => {
  const response = await axios.get(`${BASE_URL}/profile/`, { headers: authHeaders() });
  return response.data;
};

export const saveProfile = async (profile) => {
  const response = await axios.post(`${BASE_URL}/profile/`, profile, { headers: authHeaders() });
  return response.data;
};

export const getStats = async () => {
  try {
    const response = await axios.get(`${BASE_URL}/stats/`, { headers: authHeaders() });
    return response.data;
  } catch {
    return null;
  }
};

export const exportItems = async () => {
  const response = await axios.get(`${BASE_URL}/items/export`, {
    headers: authHeaders(),
    responseType: "blob",
  });
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const a = document.createElement("a");
  a.href = url;
  a.download = "my_diary.csv";
  a.click();
  window.URL.revokeObjectURL(url);
};

export const setSongOfDay = async (song) => {
  const res = await axios.patch(`${BASE_URL}/profile/song-of-day`, song, { headers: authHeaders() });
  return res.data;
};

export const getFeed = async () => {
  const response = await axios.get(`${BASE_URL}/friends/feed`, { headers: authHeaders() });
  return response.data;
};

export const getUserActivity = async (userId) => {
  const response = await axios.get(`${BASE_URL}/activity/user/${userId}`, { headers: authHeaders() });
  return response.data;
};

export const getActivityComments = async (activityId) => {
  const response = await axios.get(`${BASE_URL}/activity/${activityId}/comments`, { headers: authHeaders() });
  return response.data;
};

export const addActivityComment = async (activityId, content) => {
  const response = await axios.post(`${BASE_URL}/activity/${activityId}/comment`, { content }, { headers: authHeaders() });
  return response.data;
};

export const deleteActivityComment = async (commentId) => {
  await axios.delete(`${BASE_URL}/activity/comment/${commentId}`, { headers: authHeaders() });
};

// Wishes
export const getWishes = async () => {
  const response = await axios.get(`${BASE_URL}/wishes/`, { headers: authHeaders() });
  return response.data;
};

export const createWish = async (content) => {
  const response = await axios.post(`${BASE_URL}/wishes/`, { content }, { headers: authHeaders() });
  return response.data;
};

export const upvoteWish = async (id) => {
  const response = await axios.post(`${BASE_URL}/wishes/${id}/upvote`, {}, { headers: authHeaders() });
  return response.data;
};

export const deleteWish = async (id) => {
  await axios.delete(`${BASE_URL}/wishes/${id}`, { headers: authHeaders() });
};

// Diary
export const getDiaryPages = async () => {
  const response = await axios.get(`${BASE_URL}/diary/`, { headers: authHeaders() });
  return response.data;
};

export const addDiaryPage = async (page = {}) => {
  const response = await axios.post(`${BASE_URL}/diary/`, page, { headers: authHeaders() });
  return response.data;
};

export const updateDiaryPage = async (id, data) => {
  const response = await axios.put(`${BASE_URL}/diary/${id}`, data, { headers: authHeaders(), silent: true });
  return response.data;
};

export const deleteDiaryPage = async (id) => {
  await axios.delete(`${BASE_URL}/diary/${id}`, { headers: authHeaders() });
};