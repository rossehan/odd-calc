'use client'
import { createContext, useContext, useReducer, useEffect } from 'react'
import { storage } from '@/lib/storage'
import { updateCorrectionFactor } from '@/lib/prediction'

const AppContext = createContext()

const initialState = {
  pricing: {},
  settlements: {},
  extraOrders: {},
  apiOrders: {},
  onboarded: false,
  quotePdf: null,
  dailyOrders: {},
  correctionFactors: {},
  loading: true,
}

function reducer(state, action) {
  switch (action.type) {
    case 'INIT':
      return { ...state, ...action.payload, loading: false }
    case 'SET_PRICING':
      storage.setPricing(action.payload)
      return { ...state, pricing: action.payload }
    case 'SET_SETTLEMENT':
      storage.setSettlement(action.month, action.payload)
      return { ...state, settlements: { ...state.settlements, [action.month]: action.payload } }
    case 'SET_EXTRA_ORDERS':
      storage.setExtraOrders(action.month, action.payload)
      return { ...state, extraOrders: { ...state.extraOrders, [action.month]: action.payload } }
    case 'SET_API_ORDERS':
      storage.setApiOrders(action.month, action.payload)
      return { ...state, apiOrders: { ...state.apiOrders, [action.month]: action.payload } }
    case 'SET_ONBOARDED':
      storage.setOnboarded(action.payload)
      return { ...state, onboarded: action.payload }
    case 'SET_QUOTE_PDF':
      storage.setQuotePdf(action.payload)
      return { ...state, quotePdf: action.payload }
    case 'SET_DAILY_ORDERS':
      storage.setDailyOrders(action.month, action.payload)
      return { ...state, dailyOrders: { ...state.dailyOrders, [action.month]: action.payload } }
    case 'SET_CORRECTION_FACTORS':
      storage.setCorrectionFactors(action.payload)
      return { ...state, correctionFactors: action.payload }
    case 'UPDATE_CORRECTION': {
      const factors = { ...state.correctionFactors }
      const item = action.item
      const prev = factors[item] || { factor: 1.0, history: [] }
      const newFactor = updateCorrectionFactor({
        prevFactor: prev.factor,
        predicted: action.predicted,
        actual: action.actual,
        historyCount: prev.history.length,
      })
      factors[item] = {
        factor: newFactor,
        history: [...prev.history, { month: action.month, predicted: action.predicted, actual: action.actual }],
      }
      storage.setCorrectionFactors(factors)
      return { ...state, correctionFactors: factors }
    }
    default:
      return state
  }
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState)

  useEffect(() => {
    dispatch({
      type: 'INIT',
      payload: {
        pricing: storage.getPricing(),
        settlements: storage.getSettlements(),
        extraOrders: storage.getExtraOrders(),
        apiOrders: storage.getApiOrders(),
        onboarded: storage.isOnboarded(),
        quotePdf: storage.getQuotePdf(),
        dailyOrders: storage.getDailyOrders(),
        correctionFactors: storage.getCorrectionFactors(),
      },
    })
  }, [])

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
