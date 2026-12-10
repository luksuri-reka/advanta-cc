// app/admin/complaint-users/page.tsx
'use client';

import { useComplaintActor } from '@/app/admin/ComplaintAccessProvider';
import { complaintPermissionLabels, hasComplaintPermission as can, normalizeComplaintPermissions, type ComplaintPermission } from '@/app/utils/complaintPermissions';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { logout } from '../../utils/auth';
import { supabase } from '../../utils/supabase';
import {
  UserGroupIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  ChartBarIcon,
  ShieldCheckIcon,
  ArrowLeftIcon,
  MapPinIcon, // 🔥 TAMBAHKAN
  XMarkIcon // Pastikan XMarkIcon di-import
} from '@heroicons/react/24/outline';
import Link from 'next/link';
import AdminSpinner from '../components/AdminSpinner';

interface ComplaintUser {
  user_id: string;
  full_name: string;
  email: string;
  department: string;
  job_title: string;
  complaint_permissions: Record<string, boolean>;
  max_assigned_complaints: number;
  assigned_regions?: string[]; // 🔥 TAMBAHKAN
  current_assigned_count: number;
  total_resolved_complaints: number;
  avg_resolution_time: string | null;
  customer_satisfaction_avg: number | null;
  whatsapp_number?: string;
  is_active: boolean;
  last_active_at: string | null;
}

// Data untuk auth users
interface AuthUser {
  id: string;
  email: string;
  name: string; // ← FIXED: ubah dari full_name
  created_at?: string;
}

// Data yang dikirim ke form
interface FormData {
  user_id: string;
  department: string; // tidak boleh null
  job_title: string;  // tidak boleh null
  whatsapp_number: string;
  max_assigned_complaints: number;
  assigned_regions: string[]; // 🔥 TAMBAHKAN
  is_active: boolean;
  complaint_permissions: Record<string, boolean>;
}

async function fetchUserList<T>(url: string): Promise<T[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      if (response.status === 401) throw new Error('Sesi Anda telah berakhir. Silakan masuk kembali.');
      if (response.status === 403) throw new Error('Anda tidak memiliki izin untuk mengelola Complaint Team.');
      throw new Error('Daftar user gagal dimuat.');
    }
    const result = await response.json();
    if (!Array.isArray(result.data)) throw new Error('Daftar user gagal dimuat.');
    return result.data;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Permintaan melebihi batas waktu.');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export default function ComplaintUsersPage() {
  const router = useRouter();
  const user = useComplaintActor();
  const [users, setUsers] = useState<ComplaintUser[]>([]);
  const [availableAuthUsers, setAvailableAuthUsers] = useState<AuthUser[]>([]);

  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [loadingAuthUsers, setLoadingAuthUsers] = useState(false);
  const [authUsersError, setAuthUsersError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<ComplaintUser | null>(null);
  const [provinces, setProvinces] = useState<{ id: number, name: string }[]>([]); // 🔥 TAMBAHKAN
  const [formData, setFormData] = useState<FormData>({
    user_id: '',
    department: '',
    job_title: '',
    whatsapp_number: '',
    max_assigned_complaints: 5,
    assigned_regions: [], // 🔥 TAMBAHKAN
    is_active: true,
    complaint_permissions: {}
  });

  const formatDepartment = (dept: string) => {
    const departments: Record<string, string> = {
      admin: 'Admin',
      customer_service: 'Customer Service',
      quality_assurance: 'Quality Assurance',
      technical: 'Technical',
      management: 'Management',
      observasi: 'Verifikasi',
      investigasi_1: 'Investigasi 1',
      investigasi_2: 'Investigasi 2',
      lab_testing: 'Lab Testing',
      sales: 'Sales'
    };
    return departments[dept] || dept;
  };


  useEffect(() => {
    if (can(user, 'canManageComplaintUsers')) {
      void loadComplaintUsers();
      void loadProvinces();
    }
  }, [user]);

  const hasPermission = (permission: ComplaintPermission) => can(user, permission);

  const loadComplaintUsers = async () => {
    setLoading(true);
    setListError('');
    try {
      setUsers(await fetchUserList<ComplaintUser>('/api/admin/complaint-users'));
    } catch (error) {
      console.error('Error loading complaint users:', error);
      setListError(error instanceof Error ? error.message : 'Daftar user gagal dimuat.');
    } finally {
      setLoading(false);
    }
  };

  const loadProvinces = async () => {
    const { data, error } = await supabase.from('provinces').select('id, name').order('name');
    if (error) console.error('Error loading provinces:', error.message);
    else setProvinces(data);
  };

  const loadAvailableAuthUsers = async () => {
    setLoadingAuthUsers(true);
    setAuthUsersError('');
    try {
      setAvailableAuthUsers(await fetchUserList<AuthUser>('/api/admin/auth-users'));
    } catch (error) {
      console.error('Error loading auth users:', error);
      setAuthUsersError(error instanceof Error ? error.message : 'Daftar akun gagal dimuat.');
    } finally {
      setLoadingAuthUsers(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/admin/login');
  };

  const openModal = (user: ComplaintUser | null) => {
    if (user) {
      setEditingUser(user);
      setFormData({
        user_id: user.user_id,
        department: user.department || '', // ← Handle null
        job_title: user.job_title || '', // ← Handle null
        whatsapp_number: user.whatsapp_number || '',
        max_assigned_complaints: user.max_assigned_complaints || 5,
        assigned_regions: user.assigned_regions || [], // 🔥 TAMBAHKAN
        is_active: user.is_active ?? true, // ← Handle null/undefined
        complaint_permissions: normalizeComplaintPermissions(user.complaint_permissions)
      });
    } else {
      setEditingUser(null);
      setAvailableAuthUsers([]);
      void loadAvailableAuthUsers();
      setFormData({
        user_id: '',
        department: '',
        job_title: '',
        whatsapp_number: '',
        max_assigned_complaints: 5,
        assigned_regions: [], // 🔥 TAMBAHKAN
        is_active: true,
        complaint_permissions: {}
      });
    }
    setShowModal(true);
  };

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;

    if (type === 'checkbox') {
      const { checked } = e.target as HTMLInputElement;
      setFormData(prev => ({
        ...prev,
        complaint_permissions: {
          ...prev.complaint_permissions,
          [name]: checked
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: type === 'number' ? (parseInt(value) || 0) : (value || '') // ← Handle empty
      }));
    }
  };

  const handleToggleChange = (name: string, checked: boolean) => {
    setFormData(prev => ({
      ...prev,
      [name]: checked
    }));
  };

  const [isSaving, setIsSaving] = useState(false);

  // Ganti handleSubmit function
  // Ganti handleSubmit function
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setIsSaving(true);

    let apiData: any;

    if (editingUser) {
      // UPDATE existing user
      apiData = {
        user_id: editingUser.user_id,
        department: formData.department || 'customer_service',
        job_title: formData.job_title || null,
        whatsapp_number: formData.whatsapp_number || null,
        max_assigned_complaints: formData.max_assigned_complaints || 5,
        assigned_regions: formData.assigned_regions, // 🔥 TAMBAHKAN
        is_active: formData.is_active,
        complaint_permissions: formData.complaint_permissions
      };
    } else {
      // CREATE new user
      console.log('Available users:', availableAuthUsers); // ← Debug
      console.log('Selected user_id:', formData.user_id); // ← Debug

      const selectedAuthUser = availableAuthUsers.find(u => u.id === formData.user_id);
      console.log('Found user:', selectedAuthUser); // ← Debug

      if (!selectedAuthUser) {
        alert(`User tidak ditemukan!\nuser_id: ${formData.user_id}\nAvailable: ${availableAuthUsers.length} users`);
        setIsSaving(false);
        return;
      }

      if (!selectedAuthUser.name || selectedAuthUser.name.trim() === '') {
        alert('User tidak memiliki nama lengkap. Silakan update profil user di auth terlebih dahulu.');
        setIsSaving(false);
        return;
      }

      apiData = {
        user_id: formData.user_id,
        full_name: selectedAuthUser.name.trim(), // ← Ubah dari full_name ke name
        department: formData.department || 'customer_service',
        job_title: formData.job_title?.trim() || null,
        whatsapp_number: formData.whatsapp_number?.trim() || null,
        max_assigned_complaints: formData.max_assigned_complaints || 5,
        assigned_regions: formData.assigned_regions, // 🔥 TAMBAHKAN
        is_active: formData.is_active,
        complaint_permissions: formData.complaint_permissions
      };
    }

    console.log('Sending data:', apiData); // ← Debug log

    try {
      const method = editingUser ? 'PATCH' : 'POST';
      const url = '/api/admin/complaint-users'; // ← Simplified URL

      const response = await fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(apiData),
      });

      const result = await response.json();

      if (response.ok) {
        alert(editingUser ? 'User berhasil diperbarui' : 'User berhasil ditambahkan');
        setShowModal(false);
        loadComplaintUsers();
      } else {
        console.error('API Error:', result);
        alert(`Error: ${result.error || result.message || 'Gagal menyimpan'}`);
      }
    } catch (error) {
      console.error('Failed to save user:', error);
      alert('Gagal menyimpan user. Cek console untuk detail.');
    } finally {
      setIsSaving(false);
    }
  };

  const formatInterval = (interval: string | null) => {
    if (!interval) return '-';
    // ... (logika formatInterval)
    return interval; // Placeholder
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleString('id-ID');
  };

  if (!can(user, 'canManageComplaintUsers')) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 dark:from-gray-900 dark:via-black dark:to-gray-900 flex items-center justify-center">
        <p>Anda tidak memiliki izin untuk mengelola Complaint Team.</p>
      </div>
    );
  }

  const permissionList = Object.entries(complaintPermissionLabels).map(([id, name]) => ({ id, name }));

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 dark:from-gray-900 dark:via-black dark:to-gray-900">
      <main className="mx-auto w-full py-8 px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-3">
              <UserGroupIcon className="h-8 w-8 text-emerald-600" />
              Manajemen User Keluhan
            </h1>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
              Kelola admin yang dapat mengakses dan mengelola keluhan.
            </p>
          </div>
          {hasPermission('canManageComplaintUsers') && (
            <div className="flex-shrink-0">
              <button
                type="button"
                onClick={() => openModal(null)}
                className="inline-flex items-center gap-x-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 transition-all active:scale-95"
              >
                <PlusIcon className="-ml-0.5 h-5 w-5" aria-hidden="true" />
                Tambah User
              </button>
            </div>
          )}
        </div>

        {/* Table Section */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Nama</th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Departemen</th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Status</th>
                  <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Beban</th>
                  <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Total Selesai</th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Izin</th>
                  <th className="px-6 py-3 text-right text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Aksi</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="text-center py-16">
                      <AdminSpinner text="Memuat data user..." size="sm" />
                    </td>
                  </tr>
                ) : listError ? (
                  <tr>
                    <td colSpan={7} className="text-center py-16 px-6">
                      <p role="alert" className="text-sm text-red-600 dark:text-red-400">{listError}</p>
                      <button type="button" onClick={loadComplaintUsers} className="mt-3 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                        Coba lagi
                      </button>
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-16 px-6">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Belum ada data</h3>
                      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Mulai dengan menambahkan data user baru.</p>
                    </td>
                  </tr>
                ) : (
                  users.map((member) => (
                    <tr key={member.user_id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900 dark:text-white">{member.full_name}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">{member.email}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300">
                          {formatDepartment(member.department) || 'N/A'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${member.is_active
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
                          : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                          }`}>
                          {member.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-center text-gray-900 dark:text-white">
                        {member.current_assigned_count} / {member.max_assigned_complaints}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-center text-gray-900 dark:text-white">
                        {member.total_resolved_complaints}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300">
                          {Object.values(member.complaint_permissions ?? {}).filter(Boolean).length} Izin
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <Link href={`/admin/complaint-users/${member.user_id}`} className="text-blue-600 hover:text-blue-900 dark:hover:text-blue-400 inline-flex items-center gap-1">
                          <ChartBarIcon className="h-4 w-4" /> Detail
                        </Link>
                        {hasPermission('canManageComplaintUsers') && (
                          <button onClick={() => openModal(member)} className="text-emerald-600 hover:text-emerald-900 dark:hover:text-emerald-400 ml-4 inline-flex items-center gap-1">
                            <PencilIcon className="h-4 w-4" /> Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Modal Form */}
      {showModal && (
        <div className="fixed inset-0 z-[1000] overflow-y-auto" aria-labelledby="modal-title" role="dialog" aria-modal="true">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            {/* Background overlay */}
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75 dark:bg-gray-900 dark:bg-opacity-75 transition-opacity" aria-hidden="true"></div>

            {/* Modal panel */}
            <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>
            <div className="inline-block align-bottom bg-white dark:bg-gray-800 rounded-2xl text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full">
              <form onSubmit={handleSubmit}>
                <div className="flex justify-between items-center p-6 border-b border-gray-200 dark:border-gray-700">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white" id="modal-title">
                    {editingUser ? 'Edit User' : 'Tambah User'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="text-gray-400 dark:text-gray-500 hover:text-gray-500 dark:hover:text-gray-300"
                  >
                    <XMarkIcon className="h-6 w-6" />
                  </button>
                </div>

                <div className="px-6 py-6 bg-white dark:bg-gray-800 space-y-6">
                  {/* User Selection */}
                  <div>
                    <label htmlFor="user_id" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Pilih User dari Akun Terdaftar
                    </label>
                    <select
                      id="user_id"
                      name="user_id"
                      value={formData.user_id}
                      onChange={handleFormChange}
                      disabled={!!editingUser || loadingAuthUsers || !!authUsersError || availableAuthUsers.length === 0}
                      className="mt-1 block w-full py-3 px-4 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm disabled:bg-gray-100 dark:disabled:bg-gray-600"
                      required
                    >
                      <option value="" disabled>
                        {loadingAuthUsers ? 'Memuat akun…' : authUsersError ? 'Akun gagal dimuat' : availableAuthUsers.length === 0 ? 'Tidak ada user tersedia' : 'Pilih user...'}
                      </option>
                      {availableAuthUsers.map(u => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.email})  {/* ← Fixed: ubah dari u.full_name ke u.name */}
                        </option>
                      ))}
                      {editingUser && (
                        <option value={editingUser.user_id} disabled>
                          {editingUser.full_name} ({editingUser.email})
                        </option>
                      )}
                    </select>
                    {!editingUser && authUsersError && (
                      <div className="mt-2 text-sm">
                        <p role="alert" className="text-red-600 dark:text-red-400">{authUsersError}</p>
                        <button type="button" onClick={loadAvailableAuthUsers} className="font-semibold text-emerald-700 dark:text-emerald-400">
                          Coba lagi
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* DROPDOWN DEPARTEMEN - DIPERBAIKI */}
                    <div>
                      <label htmlFor="department" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Departemen
                      </label>
                      <select
                        name="department"
                        id="department"
                        value={formData.department || ''} // ← Always string
                        onChange={handleFormChange}
                        className="mt-1 block w-full py-3 px-4 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                        required
                      >
                        <option value="">-- Pilih Departemen --</option>
                        <option value="admin">Admin</option>
                        <option value="customer_service">Customer Service</option>
                        <option value="quality_assurance">Quality Assurance</option>
                        <option value="technical">Technical</option>
                        <option value="management">Management</option>
                        <option value="observasi">Verifikasi</option>
                        <option value="investigasi_1">Investigasi 1</option>
                        <option value="investigasi_2">Investigasi 2</option>
                        <option value="lab_testing">Lab Testing</option>
                        <option value="sales">Sales</option>
                      </select>
                    </div>

                    {/* Job Title tetap sama */}
                    <div>
                      <label htmlFor="job_title" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Jabatan
                      </label>
                      <input
                        type="text"
                        name="job_title"
                        id="job_title"
                        value={formData.job_title || ''} // ← Always string
                        onChange={handleFormChange}
                        className="mt-1 block w-full py-3 px-4 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                        placeholder="cth: Staff Support"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label htmlFor="max_assigned_complaints" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Batas Beban Keluhan
                      </label>
                      <input
                        type="number"
                        name="max_assigned_complaints"
                        id="max_assigned_complaints"
                        value={formData.max_assigned_complaints}
                        onChange={handleFormChange}
                        min="1"
                        className="mt-1 block w-full py-3 px-4 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="whatsapp_number" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Nomor WhatsApp
                      </label>
                      <input
                        type="text"
                        name="whatsapp_number"
                        id="whatsapp_number"
                        value={formData.whatsapp_number || ''}
                        onChange={handleFormChange}
                        className="mt-1 block w-full py-3 px-4 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                        placeholder="cth: 6281234..."
                      />
                    </div>
                  </div>

                  {/* UI Multi-select Wilayah Penugasan */}
                  {formData.department && !['admin', 'management', 'sales'].includes(formData.department) && (
                    <div className="p-6 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800">
                      <div className="flex items-center gap-3 mb-4">
                        <MapPinIcon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                        <h4 className="text-lg font-bold text-gray-900 dark:text-white">Wilayah Penugasan</h4>
                      </div>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                        Pilih provinsi mana saja yang dapat dikelola oleh CS ini. Kosongi untuk melihat semua keluhan.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-60 overflow-y-auto pr-2">
                        {provinces.map(prov => (
                          <label key={prov.id} className="flex items-center gap-2 p-2 rounded-lg hover:bg-white dark:hover:bg-gray-800 transition-colors cursor-pointer border border-transparent hover:border-gray-200 dark:hover:border-gray-700">
                            <input
                              type="checkbox"
                              checked={formData.assigned_regions.includes(prov.name)}
                              onChange={(e) => {
                                if (e.target.checked) setFormData(prev => ({ ...prev, assigned_regions: [...prev.assigned_regions, prov.name] }))
                                else setFormData(prev => ({ ...prev, assigned_regions: prev.assigned_regions.filter(r => r !== prov.name) }))
                              }}
                              className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-gray-300 dark:border-gray-600 dark:bg-gray-700"
                            />
                            <span className="text-sm text-gray-700 dark:text-gray-300 truncate">{prov.name}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Permissions Section */}
                  <div className="p-6 bg-gray-50 dark:bg-gray-700/50 rounded-xl border border-gray-200 dark:border-gray-600">
                    <div className="flex items-center gap-3 mb-4">
                      <ShieldCheckIcon className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                      <h4 className="text-lg font-bold text-gray-900 dark:text-white">Izin Keluhan</h4>
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                      Atur izin spesifik untuk user ini terkait manajemen keluhan.
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                      {permissionList.map(permission => (
                        <label key={permission.id} className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            name={permission.id}
                            checked={!!formData.complaint_permissions[permission.id]}
                            onChange={handleFormChange}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-gray-300 dark:bg-gray-600 peer-focus:ring-4 peer-focus:ring-emerald-300 dark:peer-focus:ring-emerald-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                          <span className="ml-3 text-sm font-medium text-gray-900 dark:text-gray-300">{permission.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Active Toggle */}
                  <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700/50 rounded-xl">
                    <span className="font-medium text-gray-900 dark:text-white">Status User</span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.is_active}
                        onChange={(e) => handleToggleChange('is_active', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-300 dark:bg-gray-600 peer-focus:ring-4 peer-focus:ring-emerald-300 dark:peer-focus:ring-emerald-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/50">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-6 py-2.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 font-semibold rounded-xl ring-1 ring-inset ring-gray-300 dark:ring-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving || (!editingUser && (!formData.user_id || loadingAuthUsers || !!authUsersError || availableAuthUsers.length === 0))}
                    className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white font-semibold rounded-xl hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isSaving ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Menyimpan...
                      </>
                    ) : (
                      <>
                        <CheckCircleIcon className="h-5 w-5" />
                        Simpan User
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div >
      )
      }
    </div >
  );
}
