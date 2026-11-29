import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';

interface Employee {
  _id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string;
  department: 'Engineering' | 'Security' | 'DevOps' | 'HR' | 'Finance';
  salary: number;
  joinDate: string;
  status: 'Active' | 'On Leave' | 'Probation';
}

function MongoStatusBadge() {
  const [status, setStatus] = useState<'connected' | 'connecting' | 'disconnected'>('connecting');

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const res = await fetch('/api/health');
        if (!res.ok) throw new Error('offline');
        const data = await res.json();
        if (active) setStatus(data.db === 'connected' ? 'connected' : 'connecting');
      } catch {
        if (active) setStatus('disconnected');
      }
    };
    check();
    const id = setInterval(check, 5000);
    return () => { active = false; clearInterval(id); };
  }, []);

  const styles = {
    connected: { bg: '#dcfce7', color: '#166534', border: '#86efac', label: 'MongoDB: Connected' },
    connecting: { bg: '#fef3c7', color: '#92400e', border: '#fde68a', label: 'MongoDB: Connecting...' },
    disconnected: { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5', label: 'MongoDB: Disconnected' }
  }[status];

  return (
    <div style={{
      position: 'fixed', top: 14, right: 18, zIndex: 50,
      background: styles.bg, color: styles.color, border: `1px solid ${styles.border}`,
      padding: '6px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600,
      fontFamily: 'sans-serif', boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
    }}>
      ● {styles.label}
    </div>
  );
}

const PrivateRoute = ({ children }: { children: React.ReactNode }) => {
  const token = localStorage.getItem('emp_token');
  return token ? <>{children}</> : <Navigate to="/login" replace />;
};

function LoginPage() {
  const navigate = useNavigate();
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (isRegister && name.trim().length < 2) return setError('Name must be at least 2 characters.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError('Please enter a valid email address.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');

    try {
      const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isRegister ? { name, email, password } : { email, password })
      });
      let data: any = {};
      try { data = await res.json(); } catch {}
      if (!res.ok) return setError(data.message || `Server error (${res.status}). Ensure backend server.js is running.`);
      localStorage.setItem('emp_token', data.token);
      localStorage.setItem('emp_user', JSON.stringify(data.user));
      navigate('/employees');
    } catch (err: any) {
      setError(err.message || 'Network error');
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', fontFamily: 'sans-serif' }}>
      <MongoStatusBadge />
      <form onSubmit={handleSubmit} style={{ width: '100%', maxWidth: 400, background: '#fff', padding: 28, borderRadius: 10, border: '1px solid #e2e8f0' }}>
        <h2 style={{ margin: '0 0 6px' }}>{isRegister ? 'Create Account' : 'Employee Portal Login'}</h2>
        <p style={{ margin: '0 0 18px', color: '#64748b', fontSize: 13 }}>React + TypeScript + MongoDB Cloud</p>
        {error && <div style={{ background: '#fee2e2', color: '#991b1b', padding: 10, borderRadius: 6, marginBottom: 12, fontSize: 13 }}>{error}</div>}
        {isRegister && (
          <input placeholder="Full Name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} required />
        )}
        <input type="email" placeholder="Email Address" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} required />
        <input type="password" placeholder="Password (min 6 chars)" autoComplete={isRegister ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} style={inputStyle} required />
        <button type="submit" style={{ width: '100%', padding: 10, background: '#2563eb', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 600, cursor: 'pointer' }}>
          {isRegister ? 'Register & Enter' : 'Sign In'}
        </button>
        <p style={{ textAlign: 'center', marginTop: 14, fontSize: 13, color: '#64748b' }}>
          {isRegister ? 'Already have an account?' : 'Need an account?'}{' '}
          <button type="button" onClick={() => { setIsRegister(!isRegister); setError(''); }} style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', fontWeight: 600 }}>
            {isRegister ? 'Sign In' : 'Register'}
          </button>
        </p>
      </form>
    </div>
  );
}

function EmployeesPage() {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    employeeCode: '',
    fullName: '',
    email: '',
    phone: '',
    department: 'Engineering',
    salary: '',
    joinDate: '',
    status: 'Active'
  });

  const token = localStorage.getItem('emp_token');
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const loadEmployees = async () => {
    const res = await fetch('/api/employees', { headers });
    if (res.status === 401) {
      localStorage.removeItem('emp_token');
      return navigate('/login');
    }
    if (res.ok) setEmployees(await res.json());
  };

  useEffect(() => { loadEmployees(); }, []);

  const validateForm = () => {
    if (!/^EMP-\d{3,}$/i.test(form.employeeCode.trim())) return 'Employee Code must match EMP-101 format.';
    if (form.fullName.trim().length < 3) return 'Full Name must be at least 3 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Invalid email format.';
    if (!/^[0-9+\-\s]{10,15}$/.test(form.phone.trim())) return 'Phone must be 10-15 digits.';
    if (Number(form.salary) <= 0) return 'Salary must be greater than 0.';
    if (!form.joinDate) return 'Join Date is required.';
    return '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateForm();
    if (err) return setFormError(err);
    setFormError('');

    const payload = { ...form, salary: Number(form.salary) };
    const url = editingId ? `/api/employees/${editingId}` : '/api/employees';
    const method = editingId ? 'PUT' : 'POST';

    const res = await fetch(url, { method, headers, body: JSON.stringify(payload) });
    let data: any = {};
    try { data = await res.json(); } catch {}
    if (!res.ok) return setFormError(data.message || 'Failed to save employee');

    setEditingId(null);
    setForm({ employeeCode: '', fullName: '', email: '', phone: '', department: 'Engineering', salary: '', joinDate: '', status: 'Active' });
    loadEmployees();
  };

  const handleEdit = (emp: Employee) => {
    setEditingId(emp._id);
    setForm({
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      email: emp.email,
      phone: emp.phone,
      department: emp.department,
      salary: String(emp.salary),
      joinDate: emp.joinDate,
      status: emp.status
    });
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/employees/${id}`, { method: 'DELETE', headers });
    loadEmployees();
  };

  return (
    <div style={{ maxWidth: 1120, margin: '0 auto', padding: 24, fontFamily: 'sans-serif' }}>
      <MongoStatusBadge />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, paddingRight: 170 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>Employee Records (Protected Route)</h1>
          <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>Connected to MongoDB Cloud (employee_portal)</p>
        </div>
        <button onClick={() => { localStorage.removeItem('emp_token'); navigate('/login'); }} style={{ padding: '8px 14px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
          Logout
        </button>
      </div>

      <form onSubmit={handleSubmit} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: 18, marginBottom: 20 }}>
        <h3 style={{ marginTop: 0 }}>{editingId ? 'Edit Employee' : 'Add New Employee'}</h3>
        {formError && <div style={{ background: '#fee2e2', color: '#991b1b', padding: 10, borderRadius: 6, marginBottom: 12, fontSize: 13 }}>{formError}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <input placeholder="Code (EMP-101)" value={form.employeeCode} onChange={(e) => setForm({ ...form, employeeCode: e.target.value })} style={inputStyle} />
          <input placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} style={inputStyle} />
          <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={inputStyle} />
          <input placeholder="Phone (10-15 digits)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} style={inputStyle} />
          <select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} style={inputStyle}>
            <option value="Engineering">Engineering</option>
            <option value="Security">Security</option>
            <option value="DevOps">DevOps</option>
            <option value="HR">HR</option>
            <option value="Finance">Finance</option>
          </select>
          <input type="number" placeholder="Salary ($)" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} style={inputStyle} />
          <input type="date" value={form.joinDate} onChange={(e) => setForm({ ...form, joinDate: e.target.value })} style={inputStyle} />
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} style={inputStyle}>
            <option value="Active">Active</option>
            <option value="On Leave">On Leave</option>
            <option value="Probation">Probation</option>
          </select>
        </div>
        <button type="submit" style={{ marginTop: 12, padding: '9px 18px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 600, cursor: 'pointer' }}>
          {editingId ? 'Update Employee' : 'Create Employee'}
        </button>
      </form>

      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead>
            <tr style={{ background: '#f1f5f9', textAlign: 'left' }}>
              <th style={thStyle}>Code</th><th style={thStyle}>Name</th><th style={thStyle}>Email</th>
              <th style={thStyle}>Department</th><th style={thStyle}>Salary</th><th style={thStyle}>Status</th><th style={thStyle}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((emp) => (
              <tr key={emp._id} style={{ borderTop: '1px solid #e2e8f0' }}>
                <td style={thStyle}><code>{emp.employeeCode}</code></td>
                <td style={thStyle}>{emp.fullName}</td>
                <td style={thStyle}>{emp.email}</td>
                <td style={thStyle}>{emp.department}</td>
                <td style={thStyle}>${emp.salary.toLocaleString()}</td>
                <td style={thStyle}>{emp.status}</td>
                <td style={thStyle}>
                  <button onClick={() => handleEdit(emp)} style={{ marginRight: 6, padding: '4px 10px', cursor: 'pointer' }}>Edit</button>
                  <button onClick={() => handleDelete(emp._id)} style={{ padding: '4px 10px', background: '#dc2626', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer' }}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = { width: '100%', padding: '9px 11px', border: '1px solid #cbd5e1', borderRadius: 6, marginBottom: 10, boxSizing: 'border-box' };
const thStyle: React.CSSProperties = { padding: 12 };

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/employees" element={<PrivateRoute><EmployeesPage /></PrivateRoute>} />
        <Route path="*" element={<Navigate to="/employees" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
