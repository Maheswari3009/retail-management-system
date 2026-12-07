import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#030712]">
        <div className="relative flex items-center justify-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-slate-800 border-t-indigo-500"></div>
          <span className="absolute text-xs text-indigo-400 font-semibold">CSP</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Protect routes by redirecting users to their permitted dashboard
    if (user.role === 'owner') {
      return <Navigate to="/owner" replace />;
    } else {
      return <Navigate to="/worker" replace />;
    }
  }

  return children;
};

export default ProtectedRoute;
