import { useEffect, useState } from 'react';
import api from '../services/api';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/stats')
      .then(res => {
        setStats(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error("Error fetching stats:", err);
        setLoading(false);
      });
  }, []);

  if (loading) return <div className="text-center py-10 dark:text-white">Loading stats...</div>;
  if (!stats) return <div className="text-center py-10 text-red-500">Failed to load stats. Are you logged in as Admin?</div>;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">System overview and management</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* TOTAL ORDERS CARD */}
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-5 shadow-sm transition-colors">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Total Orders</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-2">{stats.total_orders}</p>
        </div>

        {/* DELIVERED CARD */}
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-5 shadow-sm transition-colors">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Delivered Orders</p>
          <p className="text-2xl font-bold text-green-600 dark:text-green-400 mt-2">{stats.delivered_orders}</p>
        </div>

        {/* TOTAL SALES CARD */}
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-5 shadow-sm transition-colors">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Total Sales</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-2">₱{Number(stats.total_sales).toLocaleString()}</p>
        </div>

        {/* TOTAL USERS CARD */}
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-5 shadow-sm transition-colors">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">Total Users</p>
          <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-2">{stats.total_users}</p>
        </div>
      </div>
    </div>
  );
}