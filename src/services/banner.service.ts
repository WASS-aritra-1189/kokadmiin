import type { AxiosResponse } from "axios";
import {
  safeBannerImageUrl,
  validateBannerFile,
  validateBannerFields,
} from "@/lib/banner-security";
import { api } from "@/lib/axios";
import { resolveBannerImage as resolveImage } from "@/lib/image-url";

export type BannerStatus = "ACTIVE" | "DEACTIVE" | "PENDING" | "DELETED";

export interface Banner {
  id: string;
  title?: string;
  image: string | null;
  imagePath: string | null;
  linkUrl?: string | null;
  status: BannerStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BannersResponse {
  success: boolean;
  data: {
    data: Banner[];
    total: number;
    page: number;
    limit: number;
  };
}

export interface BannerQuery {
  page?: number;
  limit?: number;
  status?: BannerStatus;
}

const wrap = (r: AxiosResponse<BannersResponse>) => r.data;
const wrapData = <T>(r: AxiosResponse<T | { data: T }>): T => {
  const body = r.data;
  return body && typeof body === "object" && "data" in body
    ? (body as { data: T }).data
    : (body as T);
};

export function resolveBannerImage(banner: Banner): string | null {
  return safeBannerImageUrl(resolveImage(banner.image, banner.imagePath));
}

export const bannerService = {
  getAll: (params: BannerQuery = {}) => api.get<BannersResponse>("/banner", { params }).then(wrap),

  create: async (
    file: File,
    status: BannerStatus = "ACTIVE",
    title: string = "Banner",
    linkUrl?: string,
  ) => {
    validateBannerFields(title, linkUrl);
    await validateBannerFile(file);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("status", status);
    fd.append("title", title);
    if (linkUrl?.trim()) fd.append("linkUrl", linkUrl.trim());
    return api
      .post<Banner | { data: Banner }>("/banner", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then(wrapData);
  },

  update: async (
    id: string,
    file?: File,
    status?: BannerStatus,
    title?: string,
    linkUrl?: string,
  ) => {
    validateBannerFields(title, linkUrl);
    if (file) await validateBannerFile(file);
    const fd = new FormData();
    if (file) fd.append("file", file);
    if (status) fd.append("status", status);
    if (title) fd.append("title", title);
    fd.append("linkUrl", linkUrl?.trim() ?? "");
    return api
      .patch<Banner | { data: Banner }>(`/banner/${encodeURIComponent(id)}`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then(wrapData);
  },

  changeStatus: (id: string, status: BannerStatus) =>
    api
      .patch<Banner | { data: Banner }>(`/banner/${encodeURIComponent(id)}/${status}`)
      .then(wrapData),

  delete: (id: string) => api.delete(`/banner/${encodeURIComponent(id)}`).then(wrapData),
};
