import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { TrendingUp, BarChart3, PieChart as PieIcon } from 'lucide-react';
import { ISSUE_CATEGORIES } from '../../../../constants/issueCategories';
import './AdminCharts.css';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function AdminCharts({ stats }) {
  // 1. Line Chart: 7-Day Submissions Trend (Civic Blue Theme)
  const trendData = stats?.trend || [];
  const lineChartData = {
    labels: trendData.map((t) => t.label || t.date),
    datasets: [
      {
        label: 'Civic Reports Submitted',
        data: trendData.map((t) => t.count),
        fill: true,
        borderColor: '#2563EB',
        backgroundColor: 'rgba(37, 99, 235, 0.14)',
        tension: 0.35,
        pointBackgroundColor: '#2563EB',
        pointBorderColor: '#FFFFFF',
        pointBorderWidth: 2.5,
        pointRadius: 5.5,
        pointHoverRadius: 8
      }
    ]
  };

  const lineChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0F172A',
        titleFont: { size: 12, weight: 'bold' },
        bodyFont: { size: 12 },
        padding: 10,
        cornerRadius: 6
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { stepSize: 1, color: '#64748B' },
        grid: { color: '#F1F5F9' }
      },
      x: {
        ticks: { color: '#64748B' },
        grid: { display: false }
      }
    }
  };

  // 2. Bar Chart: Category Workload (Civic Blue Spectrum)
  const byCat = stats?.byCategory || {};
  const barLabels = ISSUE_CATEGORIES.map((c) => c.label);
  const barValues = ISSUE_CATEGORIES.map((c) => byCat[c.id] || 0);

  const barChartData = {
    labels: barLabels,
    datasets: [
      {
        label: 'Report Count',
        data: barValues,
        backgroundColor: [
          '#2563EB',
          '#3B82F6',
          '#60A5FA',
          '#1D4ED8',
          '#0284C7',
          '#0EA5E9',
          '#38BDF8',
          '#93C5FD'
        ],
        borderRadius: 6
      }
    ]
  };

  const barChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0F172A',
        padding: 10,
        cornerRadius: 6
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { stepSize: 1, color: '#64748B' },
        grid: { color: '#F1F5F9' }
      },
      x: {
        ticks: {
          color: '#64748B',
          font: { size: 10 },
          maxRotation: 45,
          minRotation: 20
        },
        grid: { display: false }
      }
    }
  };

  // 3. Doughnut Chart: Status Breakdown
  const doughnutData = {
    labels: ['Submitted / Pending', 'Forwarded to Dept', 'Under Review', 'Resolved'],
    datasets: [
      {
        data: [
          stats?.submitted || 0,
          stats?.forwarded || 0,
          stats?.underReview || 0,
          stats?.resolved || 0
        ],
        backgroundColor: ['#F59E0B', '#0284C7', '#2563EB', '#10B981'],
        borderWidth: 2.5,
        borderColor: '#FFFFFF'
      }
    ]
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          boxWidth: 12,
          font: { size: 11, weight: '700' },
          color: '#475569',
          padding: 14
        }
      }
    },
    cutout: '68%'
  };

  return (
    <div className="admin-charts-section">
      <div className="charts-grid-top">
        {/* Submissions Trend Line Chart */}
        <div className="chart-card">
          <div className="chart-card__header">
            <div className="chart-card__title-wrap">
              <TrendingUp size={18} style={{ color: '#2563EB' }} />
              <h3 className="chart-card__title">CIVIC REPORTS SUBMISSION TREND</h3>
            </div>
            <span className="chart-badge">PAST 7 DAYS</span>
          </div>
          <div className="chart-canvas-wrap">
            <Line data={lineChartData} options={lineChartOptions} />
          </div>
        </div>

        {/* Category Workload Bar Chart */}
        <div className="chart-card">
          <div className="chart-card__header">
            <div className="chart-card__title-wrap">
              <BarChart3 size={18} style={{ color: '#2563EB' }} />
              <h3 className="chart-card__title">CATEGORY WORKLOAD DISTRIBUTION</h3>
            </div>
            <span className="chart-badge">ALL CATEGORIES</span>
          </div>
          <div className="chart-canvas-wrap">
            <Bar data={barChartData} options={barChartOptions} />
          </div>
        </div>
      </div>

      {/* Resolution Breakdown Doughnut */}
      <div className="chart-card chart-card--wide">
        <div className="chart-card__header">
          <div className="chart-card__title-wrap">
            <PieIcon size={18} style={{ color: '#2563EB' }} />
            <h3 className="chart-card__title">RESOLUTION STATUS BREAKDOWN</h3>
          </div>
          <span className="chart-badge">LIFECYCLE</span>
        </div>
        <div className="chart-canvas-wrap chart-canvas-wrap--doughnut">
          <Doughnut data={doughnutData} options={doughnutOptions} />
        </div>
      </div>
    </div>
  );
}
