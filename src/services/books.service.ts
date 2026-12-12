import { api } from "@/lib/axios";

export interface DropdownItem { id: string; name: string; }
export interface BookAuthor extends DropdownItem {}
export interface BookCategory extends DropdownItem {}
export interface BookLanguage { id: string; name: string; code: string; }
export interface BookGenre extends DropdownItem {}
export interface BookBoard extends DropdownItem {}
export interface BookClass extends DropdownItem { boardId: string; }
export interface BookSubject extends DropdownItem { classId: string; boardId: string; }

export interface BookInsiderImage {
  url: string;
  path: string;
}

export interface BookItem {
  averageRating: string;
  totalRatings: number;
  updatedAt: string | number | Date;
  class: any;
  id: string;
  title: string;
  isbn: string;
  authorId: string | null;
  author: BookAuthor | null;
  coAuthors: BookAuthor[];
  productCategoryId: string | null;
  productCategory: BookCategory | null;
  publisherId: string | null;
  boardId: string | null;
  board: BookBoard | null;
  classId: string | null;
  schoolClass: BookClass | null;
  subjectId: string | null;
  subject: BookSubject | null;
  genreId: string | null;
  genre: BookGenre | null;
  languageId: string | null;
  language: BookLanguage | null;
  description: string | null;
  publisher: string | null;
  publishedYear: string | null;
  pages: number | null;
  price: string;
  currency: string | null;
  discountPrice: string | null;
  coverImage: string | null;
  coverImagePath: string | null;
  insiderImages: BookInsiderImage[] | null;
  quantity: number;
  weight: number | null;
  isStaffPick: boolean;
  isNewRelease: boolean;
  newReleasePriority: number | null;
  isBestSeller: boolean;
  bestSellerPriority: number | null;
  status: string;
  createdAt: string;
}

export interface BooksListResponse {
  success: boolean;
  data: {
    data: BookItem[];
    total: number;
    page: number;
    limit: number;
  };
}

export interface BooksQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  minPrice?: number;
  maxPrice?: number;
  isNewRelease?: boolean;
  isStaffPick?: boolean;
  isBestSeller?: boolean;
  isProcurable?: boolean;
}

export interface CreateBookPayload {
  title: string;
  authorId?: string;
  coAuthorIds?: string[];
  productCategoryId?: string;
  publisherId?: string;
  boardId?: string;
  classId?: string;
  subjectId?: string;
  genreId?: string;
  languageId?: string;
  description?: string;
  publisher?: string;
  publishedYear?: string;
  pages?: number;
  price?: number;
  discountPrice?: number;
  quantity?: number;
  weight?: number;
  isStaffPick?: boolean;
  isNewRelease?: boolean;
  newReleasePriority?: number | null;
  isBestSeller?: boolean;
  bestSellerPriority?: number | null;
  status?: string;
}

// Fix: Return r.data.data for single items (unwrap one level deeper)
const wrapSingle = (r: any) => r.data?.data ?? r.data;

// Fix: For paginated responses, return the inner data object
const wrapPaginated = (r: any) => {
  const data = r.data?.data;
  return {
    data: data?.data ?? [],
    total: data?.total ?? 0,
    page: data?.page ?? 1,
    limit: data?.limit ?? 10
  };
};

// For operations that return a success message
const wrap = (r: any) => r.data;

export const booksService = {
  getAll: (params: BooksQuery = {}) => api.get("/books", { params }).then(wrapPaginated),
  findOne: (id: string) => api.get(`/books/${id}`).then(wrapSingle),
  create: (data: CreateBookPayload) => api.post("/books", data).then(wrapSingle),
  update: (id: string, data: Partial<CreateBookPayload>) => api.patch(`/books/${id}`, data).then(wrapSingle),
  updateStatus: (id: string, status: string) => api.patch(`/books/status/${id}`, { status }).then(wrap),
  toggleStaffPick: (id: string, isStaffPick: boolean) => api.patch(`/books/${id}`, { isStaffPick }).then(wrapSingle),
  toggleNewRelease: (id: string, isNewRelease: boolean) =>
    api.patch(`/books/${id}`, { isNewRelease }).then(wrapSingle),
  toggleBestSeller: (id: string, isBestSeller: boolean) =>
    api.patch(`/books/${id}`, { isBestSeller }).then(wrapSingle),
  uploadCover: (id: string, file: File) => {
    const fd = new FormData(); fd.append("file", file);
    return api.put(`/books/cover/${id}`, fd, { headers: { "Content-Type": "multipart/form-data" } }).then(wrapSingle);
  },
  uploadInsiderImages: (id: string, files: File[]) => {
    const fd = new FormData();
    files.forEach((file) => fd.append("files", file));
    return api.put(`/books/insider-images/${id}`, fd, { headers: { "Content-Type": "multipart/form-data" } }).then(wrapSingle);
  },
  delete: (id: string) => api.delete(`/books/${id}`).then(wrap),
  getBook: (id: string) => api.get(`/books/${id}`).then(wrapSingle), // Alias for findOne
};

export const catalogApi = {
  authors: (page = 1, limit = 20, search?: string) =>
    api.get("/authors", { params: { page, limit, ...(search ? { search } : {}) } }).then((r) => {
      const d = r.data?.data;
      return { items: d?.data ?? [], total: d?.total ?? 0 };
    }).catch((e) => { console.error("[catalogApi] authors ERROR", e.response?.status, e.response?.data); return { items: [], total: 0 }; }),

  productCategories: () =>
    api.get("/product-categories/active").then((r) => r.data?.data ?? []).catch(() => []),

  genres: () =>
    api.get("/genres/active").then((r) => r.data?.data ?? []).catch(() => []),

  languages: () =>
    api.get("/languages/active").then((r) => r.data?.data ?? []).catch(() => []),

  boards: () =>
    api.get("/boards/active").then((r) => r.data?.data ?? []).catch(() => []),

  classesByBoard: (boardId: string) =>
    api.get(`/school-classes/by-board/${boardId}`).then((r) => r.data?.data ?? []).catch(() => []),

  subjectsByBoardClass: (boardId: string, classId: string) =>
    api.get(`/subjects/by-board-class/${boardId}/${classId}`).then((r) => r.data?.data ?? []).catch(() => []),

  publishers: (page = 1, limit = 20, search?: string) =>
    api.get("/publishers", { params: { page, limit, ...(search ? { search } : {}) } }).then((r) => {
      const d = r.data?.data;
      return { items: d?.data ?? [], total: d?.total ?? 0 };
    }).catch((e) => { console.error("[catalogApi] publishers ERROR", e.response?.status, e.response?.data); return { items: [], total: 0 }; }),
};