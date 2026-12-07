import { useEffect, useState } from 'react';
import api from '../services/api';

export default function AdminAccounts() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchUsers = () => {
    api.get('/admin/users')
      .then(res => {
        setUsers(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleAction = async (id, action) => {
    if (action === 'delete' && !window.confirm('Delete this user permanently?')) return;
    
    try {
      if (action === 'delete') {
        await api.delete(`/admin/users/${id}`);
      } else {
        await api.patch(`/admin/users/${id}/${action}`);
      }
      fetchUsers(); // I-refresh ang listahan
    } catch (err) {
      alert('Action failed. Check console for details.');
      console.error(err);
    }
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(search.toLowerCase()) || 
    u.email.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <div className="text-center py-10 dark:text-white">Loading accounts...</div>;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Manage Accounts</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Approve, disable, or remove user accounts</p>
        </div>
        
        <input 
          type="text" 
          placeholder="Search by name or email..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:w-64 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-orange-500 focus:border-orange-500"
        />
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-100 dark:border-gray-700">
              <tr>
                <th className="text-left px-5 py-3 font-medium text-gray-600 dark:text-gray-400 text-xs uppercase tracking-wide">Name</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600 dark:text-gray-400 text-xs uppercase tracking-wide">Role</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600 dark:text-gray-400 text-xs uppercase tracking-wide">Status</th>
                <th className="text-right px-5 py-3 font-medium text-gray-600 dark:text-gray-400 text-xs uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {filteredUsers.map(user => (
                <tr key={user.id} className="hover:bg-gray-50 dark:hover:bg-gray-750 transition">
                  <td className="px-5 py-3">
                    <div className="font-medium text-gray-900 dark:text-white">{user.name}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{user.email}</div>
                  </td>
                  <td className="px-5 py-3 text-gray-600 dark:text-gray-300 capitalize">{user.role}</td>
                  <td className="px-5 py-3">
                    <span className={`inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-md border font-medium ${
                      user.status === 'approved' ? 'bg-green-50 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-400' : 
                      user.status === 'pending' ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400' : 
                      'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400'
                    }`}>
                      {user.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      {user.status !== 'approved' && user.role !== 'admin' && (
                        <button onClick={() => handleAction(user.id, 'approve')} className="text-xs font-medium text-green-600 dark:text-green-400 hover:underline">Approve</button>
                      )}
                      {user.status !== 'disabled' && user.role !== 'admin' && (
                        <button onClick={() => handleAction(user.id, 'disable')} className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline">Disable</button>
                      )}
                      {user.role !== 'admin' && (
                        <button onClick={() => handleAction(user.id, 'delete')} className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline">Delete</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}