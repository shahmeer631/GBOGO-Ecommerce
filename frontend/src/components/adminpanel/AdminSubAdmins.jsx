import React, { useEffect, useState } from 'react';
import axios from '../../config/axios';
import { toast } from 'react-toastify';
import { useShopContext } from '../../context/ShopContext';

const AdminSubAdmins = () => {
  const { isSuperAdmin } = useShopContext();
  const [subs, setSubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ fullName: '', email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/auth/admin/sub-admins');
      setSubs(res.data.subAdmins || []);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to load sub-admins');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSuperAdmin) load();
  }, [isSuperAdmin]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    setSubmitting(true);
    try {
      await axios.post('/api/auth/admin/register', {
        fullName: form.fullName,
        email: form.email,
        password: form.password
      });
      toast.success('Sub-admin created');
      setForm({ fullName: '', email: '', password: '' });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create sub-admin');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (id) => {
    if (!window.confirm('Remove this sub-admin? They will no longer be able to sign in.')) return;
    try {
      await axios.delete(`/api/auth/admin/sub-admins/${id}`);
      toast.success('Sub-admin removed');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove');
    }
  };

  if (!isSuperAdmin) {
    return (
      <div style={{ padding: 32 }}>
        <p style={{ color: '#666' }}>Only the main administrator can add or remove sub-admins.</p>
      </div>
    );
  }

  return (
    <div className="admin-subadmins-root" style={{ padding: 32, minHeight: '80vh', maxWidth: 900 }}>
      <h2 style={{ fontWeight: 700, fontSize: 28, marginBottom: 8 }}>Sub-administrators</h2>
      <p style={{ color: '#666', marginBottom: 24 }}>
        Sub-admins can approve or reject product listings. Only you can add or remove them, remove buyers/sellers, and manage payouts.
      </p>

      <div style={{ background: '#fff', borderRadius: 16, boxShadow: '0 2px 16px #0001', padding: 24, marginBottom: 32 }}>
        <h3 style={{ fontWeight: 600, marginBottom: 16 }}>Invite sub-admin</h3>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 400 }}>
          <input
            required
            placeholder="Full name"
            value={form.fullName}
            onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
            style={{ padding: '10px 12px', border: '1px solid #ddd', borderRadius: 8 }}
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            style={{ padding: '10px 12px', border: '1px solid #ddd', borderRadius: 8 }}
          />
          <input
            required
            type="password"
            placeholder="Temporary password"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            style={{ padding: '10px 12px', border: '1px solid #ddd', borderRadius: 8 }}
          />
          <button
            type="submit"
            disabled={submitting}
            style={{ padding: '12px', background: '#111', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer' }}
          >
            {submitting ? 'Creating…' : 'Create sub-admin'}
          </button>
        </form>
      </div>

      <div style={{ background: '#fff', borderRadius: 16, boxShadow: '0 2px 16px #0001', padding: 0, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#f8f8f8', textAlign: 'left' }}>
              <th style={{ padding: 14 }}>Name</th>
              <th style={{ padding: 14 }}>Email</th>
              <th style={{ padding: 14 }}>Added</th>
              <th style={{ padding: 14 }} />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} style={{ padding: 24, textAlign: 'center' }}>Loading…</td>
              </tr>
            ) : subs.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ padding: 24, textAlign: 'center', color: '#888' }}>No sub-admins yet.</td>
              </tr>
            ) : (
              subs.map((s) => (
                <tr key={s._id} style={{ borderTop: '1px solid #eee' }}>
                  <td style={{ padding: 14 }}>{s.fullName}</td>
                  <td style={{ padding: 14 }}>{s.email}</td>
                  <td style={{ padding: 14 }}>{s.createdAt ? new Date(s.createdAt).toLocaleDateString() : '—'}</td>
                  <td style={{ padding: 14 }}>
                    <button
                      type="button"
                      onClick={() => handleRemove(s._id)}
                      style={{ padding: '8px 14px', background: '#c62828', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer' }}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminSubAdmins;
