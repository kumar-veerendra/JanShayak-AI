import React from 'react';
import { ChevronDown, Tag } from 'lucide-react';
import { ISSUE_CATEGORIES } from '../../../../constants/issueCategories';
import { useLanguage } from '../../../../context/LanguageContext';
import './CategorySelect.css';

export default function CategorySelect({ selectedCategory, onSelectCategory, error }) {
  const { t } = useLanguage();

  const getCategoryLabel = (id) => t(`cat_${id}`, id);
  const getCategoryDesc = (id) => t(`cat_${id}_desc`, '');

  return (
    <div className={`category-select-group ${error ? 'category-select-group--error' : ''}`}>
      <label htmlFor="issue-category-select" className="category-select__label">
        {t('selectCategory')} <span className="category-select__required">*</span>
      </label>

      <div className="category-select__input-wrap">
        <Tag size={18} className="category-select__leading-icon" />
        <select
          id="issue-category-select"
          className="category-select__field"
          value={selectedCategory}
          onChange={(e) => onSelectCategory(e.target.value)}
        >
          <option value="" disabled>
            {t('selectCategoryPlaceholder')}
          </option>
          {ISSUE_CATEGORIES.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {getCategoryLabel(cat.id)} {getCategoryDesc(cat.id) ? `(${getCategoryDesc(cat.id)})` : ''}
            </option>
          ))}
        </select>
        <ChevronDown size={18} className="category-select__chevron" />
      </div>

      {selectedCategory && (
        <div className="category-select__helper-pill">
          <strong>{getCategoryLabel(selectedCategory)}:</strong> {getCategoryDesc(selectedCategory)}
        </div>
      )}

      {error && <span className="category-select__error-msg">{error}</span>}
    </div>
  );
}
