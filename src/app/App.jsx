import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AppProvider } from './AppContext';
import AppRoutes from './routes';

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  );
}
