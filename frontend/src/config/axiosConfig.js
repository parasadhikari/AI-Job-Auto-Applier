import axios from "axios";

import { API_BASE_URL } from "./api";

import {
    getToken,
    logout
} from "../utils/auth";

axios.interceptors.request.use(

    config => {

        const token = getToken();

        const requestUrl = new URL(
            config.url || "",
            config.baseURL || window.location.origin
        );

        const apiUrl = new URL(API_BASE_URL);

        const isOurApi =
            requestUrl.origin === apiUrl.origin &&
            requestUrl.pathname.startsWith(
                apiUrl.pathname.replace(/\/$/, "") + "/"
            );

        if (token && isOurApi) {

            config.headers.Authorization =
                `Bearer ${token}`;
        }

        return config;
    },

    error => Promise.reject(error)
);


axios.interceptors.response.use(

    response => response,

    error => {

        if (
            error.response &&
            error.response.status === 401 &&
            error.config
        ) {

            const requestUrl = new URL(
                error.config.url || "",
                error.config.baseURL ||
                window.location.origin
            );

            const apiUrl = new URL(API_BASE_URL);

            const isOurApi =
                requestUrl.origin === apiUrl.origin &&
                requestUrl.pathname.startsWith(
                    apiUrl.pathname.replace(/\/$/, "") + "/"
                );

            if (
                isOurApi &&
                !requestUrl.pathname.endsWith("/auth/login")
            ) {
                logout();
            }
        }

        return Promise.reject(error);
    }
);