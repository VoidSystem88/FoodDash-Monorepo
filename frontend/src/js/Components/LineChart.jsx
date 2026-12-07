import { useEffect, useRef } from 'react';

export default function LineChart({ labels = [], data = [], label = 'Amount (₱)' }) {
    const canvasRef = useRef(null);
    const chartRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const ChartLib = window.Chart;
        if (!canvas || !ChartLib) return;

        if (chartRef.current) {
            chartRef.current.destroy();
            chartRef.current = null;
        }

        const isDark = document.documentElement.classList.contains('dark');
        const gridColor = isDark ? '#27272a' : '#f4f4f5';
        const tickColor = isDark ? '#a1a1aa' : '#71717a';
        const pointBorderColor = isDark ? '#18181b' : '#ffffff';

        chartRef.current = new ChartLib(canvas, {
            type: 'line',
            data: {
                labels,
                datasets: [
                    {
                        label,
                        data,
                        borderColor: '#f97316',
                        backgroundColor: 'rgba(249, 115, 22, 0.1)',
                        borderWidth: 3,
                        fill: true,
                        tension: 0.4,
                        pointBackgroundColor: '#f97316',
                        pointBorderColor,
                        pointBorderWidth: 2,
                        pointRadius: 4,
                        pointHoverRadius: 6,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 400 },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: '#18181b',
                        padding: 12,
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        borderColor: '#f97316',
                        borderWidth: 1,
                        callbacks: {
                            label: (context) => `₱${parseFloat(context.parsed.y).toFixed(2)}`,
                        },
                    },
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: (v) => `₱${v}`,
                            color: tickColor,
                            font: { size: 11 },
                        },
                        grid: { color: gridColor },
                    },
                    x: {
                        ticks: { color: tickColor, font: { size: 11 } },
                        grid: { display: false },
                    },
                },
            },
        });

        return () => {
            if (chartRef.current) {
                chartRef.current.destroy();
                chartRef.current = null;
            }
        };
    }, [JSON.stringify(labels), JSON.stringify(data), label]);

    return (
        <div style={{ position: 'relative', height: '300px', width: '100%' }}>
            <canvas ref={canvasRef} />
        </div>
    );
}
