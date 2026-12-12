import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { accountPermissionService } from "@/services/permission.service";

export type MenuPermission = { menu: string; permissions: string[] };

interface PermissionsState {
  menus: MenuPermission[];
  loaded: boolean;
}

const initialState: PermissionsState = { menus: [], loaded: false };

export const fetchMyMenus = createAsyncThunk("permissions/fetchMyMenus", async () => {
  return (await accountPermissionService.getCurrentUser()) as MenuPermission[];
});

const permissionsSlice = createSlice({
  name: "permissions",
  initialState,
  reducers: {
    clearPermissions(state) {
      state.menus = [];
      state.loaded = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyMenus.fulfilled, (state, action) => {
        state.menus = action.payload;
        state.loaded = true;
      })
      .addCase(fetchMyMenus.rejected, (state) => {
        state.loaded = true; // prevent infinite retry; menus stay empty
      });
  },
});

export const { clearPermissions } = permissionsSlice.actions;
export default permissionsSlice.reducer;
