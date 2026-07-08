import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { toast } from 'react-toastify';

const ProtectedRoute = ({ children, requireSeller = false, role = null }) => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  useEffect(() => {
    console.log('ProtectedRoute - Current user:', user);
    console.log('ProtectedRoute - Token exists:', !!token);
    console.log('ProtectedRoute - Required role:', role);
    console.log('ProtectedRoute - Requires seller:', requireSeller);
  }, []);

  // If no token, redirect to login
  if (!token) {
    console.log('No token found, redirecting to login');
    return <Navigate to="/login" />;
  }

  // Check if seller route but user is not a seller
  if (requireSeller && user.role !== 'seller' && user.role !== 'user') {
    console.log('Seller route accessed by non-member');
    toast.error('Please sign in to access this page');
    return <Navigate to="/login" />;
  }

  // Admin panel: main admin or sub-admin
  if (role === 'admin') {
    if (user.role !== 'admin' && user.role !== 'sub_admin') {
      console.log('Incorrect role access attempt');
      toast.error('You do not have permission to access this page');
      return <Navigate to="/admin/login" />;
    }
  } else if (role && user.role !== role) {
    console.log('Incorrect role access attempt');
    toast.error('You do not have permission to access this page');
    return <Navigate to="/" />;
  }

  return children;
};

export default ProtectedRoute; 