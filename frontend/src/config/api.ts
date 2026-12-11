const API_BASE = import.meta.env.VITE_API_URL ?? '';

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export const API = {
  auth: {
    signInEmail: apiUrl('/api/auth/sign-in/email'),
    signUpEmail: apiUrl('/api/auth/sign-up/email'),
    getSession: apiUrl('/api/auth/get-session'),
    signOut: apiUrl('/api/auth/sign-out'),
  },
  request: {
    getAll: apiUrl('/api/v1/request/getAll'),
    create: apiUrl('/api/v1/request/create'),
    update: apiUrl('/api/v1/request/update'),
    delete: apiUrl('/api/v1/request/delete'),
    // mine 
    myRequests: apiUrl('/api/v1/request/myRequests')
  },
  trips: {
    getAll: apiUrl('/api/v1/trips/getAll'),
    create: apiUrl('/api/v1/trips/create'),
    update: apiUrl('/api/v1/trips/update'),
    delete: apiUrl('/api/v1/trips/delete'),
    //mine
    myTrips: apiUrl('/api/v1/trips/myTrips')
  },
  users:{
    me: apiUrl('/api/v1/users/me'),
    update: apiUrl('/api/v1/users/update')
  },
  matches: {
    propose: apiUrl('/api/v1/matches/propose'),
    respond: apiUrl('/api/v1/matches/respond'),
    myMatches: apiUrl('/api/v1/matches/myMatches'),
  },
  transactions: {
    create: apiUrl('/api/v1/transactions/create'),
    myTransactions: apiUrl('/api/v1/transactions/myTransactions'),
    status: apiUrl('/api/v1/transactions/status'),
    events: (transactionId: string) =>
      apiUrl(`/api/v1/transactions/events/${encodeURIComponent(transactionId)}`),
  }
} as const;