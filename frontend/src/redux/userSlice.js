import { createSlice } from "@reduxjs/toolkit"

const userSlice = createSlice({
  name: "user",
  initialState: {
    userData: null,
    authLoading: true,
    authModalOpen: false,
    authModalReason: "",
    authModalMessage: "",
  },
  reducers: {
    setUserdata: (state, action) => {
      state.userData = action.payload
      state.authLoading = false
    },
    updateCredits: (state, action) => {
      if (!state.userData) return
      const { credits, totalCredits, lowCreditThreshold, plan, isGuest } = action.payload || {}
      if (typeof credits === "number") state.userData.credits = credits
      if (typeof totalCredits === "number") state.userData.totalCredits = totalCredits
      if (typeof lowCreditThreshold === "number") {
        state.userData.lowCreditThreshold = lowCreditThreshold
      }
      if (plan !== undefined) state.userData.plan = plan
      if (isGuest !== undefined) state.userData.isGuest = isGuest
    },
    openAuthModal: (state, action) => {
      state.authModalOpen = true
      state.authModalReason = action.payload?.reason || "manual"
      state.authModalMessage = action.payload?.message || ""
    },
    closeAuthModal: (state) => {
      state.authModalOpen = false
      state.authModalReason = ""
      state.authModalMessage = ""
    },
  },
})

export const { setUserdata, updateCredits, openAuthModal, closeAuthModal } = userSlice.actions
export default userSlice.reducer
