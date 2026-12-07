import { useEffect, useState } from 'react';
import api from '../services/api';

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    api.get('/admin/orders')
      .then(res => {
        setOrders(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  const filteredOrders = orders.filter(order => {
    if (filter === 'all') return true;
    return order.status === filter;
  });

  if (loading) return <div className="text-center py-10 dark:text-white">Loading orders...</div>;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">All Orders</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Monitor all orders in the system</p>
        </div>

        {/* FILTER TABS */}
        <div className="flex gap-2 overflow-x-auto">
          {['all', 'pending', 'preparing', 'delivered', 'cancelled'].map(status => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium capitalize transition ${
                filter === status 
                  ? 'bg-gray-900 text-white dark:bg-gray-700' 
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-100 dark:border-gray-700">
              <tr>
                <th className="text-left px-5 py-3 font-medium text-gray-600 dark:text-gray-400 text-xs uppercase">Order #</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600 dark:text-gray-400 text-xs uppercase">Customer</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600 dark:text-gray-400 text-xs uppercase">Restaurant</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600 dark:text-gray-400 text-xs uppercase">Total</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600 dark:text-gray-400 text-xs uppercase">Status</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600 dark:text-gray-400 text-xs uppercase">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {filteredOrders.map(order => (
                <tr key={order.id} className="hover:bg-gray-50 dark:hover:bg-gray-750 transition">
                  <td className="px-5 py-3 font-medium text-gray-900 dark:text-white">#{order.id}</td>
                  <td className="px-5 py-3 text-gray-600 dark:text-gray-300">{order.user?.name || 'N/A'}</td>
                  <td className="px-5 py-3 text-gray-600 dark:text-gray-300">{order.restaurant?.name || 'N/A'}</td>
                  <td className="px-5 py-3 font-bold text-gray-900 dark:text-white">₱{Number(order.total_amount).toLocaleString()}</td>
                  <td className="px-5 py-3">
                    <span className={`inline-block text-xs px-2 py-0.5 rounded-md border font-medium capitalize ${
                      order.status === 'delivered' ? 'bg-green-50 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-400' : 
                      order.status === 'pending' ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400' : 
                      order.status === 'cancelled' ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400' :
                      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400'
                    }`}>
                      {order.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-xs text-gray-500 dark:text-gray-400">
                    {new Date(order.created_at).toLocaleDateString()}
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