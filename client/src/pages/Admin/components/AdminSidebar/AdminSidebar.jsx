import React from 'react';
import {
  LayoutDashboard,
  Clock,
  Send,
  FileCheck2,
  PieChart,
  Building2,
  ExternalLink,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';
import './AdminSidebar.css';

export default function AdminSidebar({
  activeTab,
  onTabChange,
  onGoHome,
  stats
}) {
  return (
    <aside className="admin-sidebar">
      <div className="admin-sidebar__brand">
        <ShieldCheck size={22} className="admin-sidebar__logo" />
        <div>
          <span className="admin-sidebar__title">OPERATIONS DESK</span>
          <span className="admin-sidebar__role">Platform Owner</span>
        </div>
      </div>

      <nav className="admin-sidebar__nav">
        {/* Tab 1: Dashboard */}
        <button
          type="button"
          className={`sidebar-nav-item ${activeTab === 'dashboard' ? 'sidebar-nav-item--active' : ''}`}
          onClick={() => onTabChange('dashboard')}
        >
          <div className="sidebar-nav-item__label">
            <LayoutDashboard size={18} />
            <span>DASHBOARD</span>
          </div>
          {activeTab === 'dashboard' && <ChevronRight size={16} className="sidebar-chevron" />}
        </button>

        {/* Tab 2: Pending Review (New citizen submissions) */}
        <button
          type="button"
          className={`sidebar-nav-item ${activeTab === 'pending' ? 'sidebar-nav-item--active' : ''}`}
          onClick={() => onTabChange('pending')}
        >
          <div className="sidebar-nav-item__label">
            <Clock size={18} />
            <span>NEEDS REVIEW</span>
          </div>
          {stats?.submitted > 0 ? (
            <span className="sidebar-counter-badge sidebar-counter-badge--pending">
              {stats.submitted}
            </span>
          ) : (
            activeTab === 'pending' && <ChevronRight size={16} className="sidebar-chevron" />
          )}
        </button>

        {/* Tab 3: Forwarded to Officers */}
        <button
          type="button"
          className={`sidebar-nav-item ${activeTab === 'forwarded' ? 'sidebar-nav-item--active' : ''}`}
          onClick={() => onTabChange('forwarded')}
        >
          <div className="sidebar-nav-item__label">
            <Send size={18} />
            <span>SENT TO OFFICERS</span>
          </div>
          {stats?.forwarded > 0 ? (
            <span className="sidebar-counter-badge sidebar-counter-badge--forwarded">
              {stats.forwarded}
            </span>
          ) : (
            activeTab === 'forwarded' && <ChevronRight size={16} className="sidebar-chevron" />
          )}
        </button>

        {/* Tab 4: All Complaints */}
        <button
          type="button"
          className={`sidebar-nav-item ${activeTab === 'reports' ? 'sidebar-nav-item--active' : ''}`}
          onClick={() => onTabChange('reports')}
        >
          <div className="sidebar-nav-item__label">
            <FileCheck2 size={18} />
            <span>ALL COMPLAINTS</span>
          </div>
          {activeTab === 'reports' && <ChevronRight size={16} className="sidebar-chevron" />}
        </button>

        {/* Tab 5: Analytics */}
        <button
          type="button"
          className={`sidebar-nav-item ${activeTab === 'categories' ? 'sidebar-nav-item--active' : ''}`}
          onClick={() => onTabChange('categories')}
        >
          <div className="sidebar-nav-item__label">
            <PieChart size={18} />
            <span>CATEGORY STATS</span>
          </div>
          {activeTab === 'categories' && <ChevronRight size={16} className="sidebar-chevron" />}
        </button>

        {/* Tab 6: Department Email Directory */}
        <button
          type="button"
          className={`sidebar-nav-item ${activeTab === 'departments' ? 'sidebar-nav-item--active' : ''}`}
          onClick={() => onTabChange('departments')}
        >
          <div className="sidebar-nav-item__label">
            <Building2 size={18} />
            <span>DEPARTMENTS</span>
          </div>
          {activeTab === 'departments' && <ChevronRight size={16} className="sidebar-chevron" />}
        </button>
      </nav>

      <div className="admin-sidebar__footer">
        <button type="button" className="sidebar-view-site-btn" onClick={onGoHome}>
          <ExternalLink size={15} />
          <span>VIEW CITIZEN SITE</span>
        </button>
      </div>
    </aside>
  );
}
