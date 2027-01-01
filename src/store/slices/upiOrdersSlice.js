import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import {
  confirmUpiOrder,
  fetchAdminUpiOrderById,
  fetchAdminUpiOrders,
  rejectUpiOrder,
} from "../../api/upiOrders";

function createUpiThunk(name, request, fallbackMessage) {
  return createAsyncThunk(
    `upiOrders/${name}`,
    async (arg, { getState, rejectWithValue }) => {
      try {
        return await request(arg, getState().auth.token);
      } catch (error) {
        return rejectWithValue(error.message || fallbackMessage);
      }
    },
  );
}

export const loadUpiOrders = createUpiThunk(
  "load",
  (_, token) => fetchAdminUpiOrders(token),
  "Failed to load UPI payments",
);
export const loadUpiOrderById = createUpiThunk(
  "loadById",
  (id, token) => fetchAdminUpiOrderById(id, token),
  "Failed to load this payment",
);
export const confirmUpiPayment = createUpiThunk(
  "confirm",
  (id, token) => confirmUpiOrder(id, token),
  "Failed to confirm this payment",
);
export const rejectUpiPayment = createUpiThunk(
  "reject",
  ({ id, reason }, token) => rejectUpiOrder(id, reason, token),
  "Failed to reject this payment",
);

const startMutation = (state) => {
  state.mutationStatus = "loading";
  state.mutationError = null;
};
const finishMutation = (state, action) => {
  state.mutationStatus = "succeeded";
  const row = action.payload;
  state.items = state.items.map((item) => (item.id === row.id ? row : item));
  if (state.selected?.id === row.id) state.selected = row;
};
const failMutation = (state, action) => {
  state.mutationStatus = "failed";
  state.mutationError = action.payload;
};

const upiOrdersSlice = createSlice({
  name: "upiOrders",
  initialState: {
    items: [],
    status: "idle",
    error: null,
    selected: null,
    detailStatus: "idle",
    detailError: null,
    mutationStatus: "idle",
    mutationError: null,
  },
  reducers: {
    upiOrderChanged(state, { payload: { id, changes } }) {
      const apply = (order) => (order?.id === id ? { ...order, ...changes } : order);
      state.items = state.items.map(apply);
      state.selected = apply(state.selected);
    },
    clearUpiOrderDetail(state) {
      state.selected = null;
      state.detailStatus = "idle";
      state.detailError = null;
      state.mutationError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadUpiOrders.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(loadUpiOrders.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.items = action.payload?.items || [];
      })
      .addCase(loadUpiOrders.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })
      .addCase(loadUpiOrderById.pending, (state) => {
        state.selected = null;
        state.detailStatus = "loading";
        state.detailError = null;
        state.mutationError = null;
      })
      .addCase(loadUpiOrderById.fulfilled, (state, action) => {
        state.detailStatus = "succeeded";
        state.selected = action.payload;
      })
      .addCase(loadUpiOrderById.rejected, (state, action) => {
        state.detailStatus = "failed";
        state.detailError = action.payload;
      })
      .addCase(confirmUpiPayment.pending, startMutation)
      .addCase(confirmUpiPayment.fulfilled, finishMutation)
      .addCase(confirmUpiPayment.rejected, failMutation)
      .addCase(rejectUpiPayment.pending, startMutation)
      .addCase(rejectUpiPayment.fulfilled, finishMutation)
      .addCase(rejectUpiPayment.rejected, failMutation);
  },
});

export const { clearUpiOrderDetail, upiOrderChanged } = upiOrdersSlice.actions;
export default upiOrdersSlice.reducer;
