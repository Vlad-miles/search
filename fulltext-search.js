/**
 * Plugin Name: BetterDocs Search Pro
 * Version: 1.0.0
 * Description: Расширенный полнотекстовый поиск для BetterDocs с использованием базы данных
 */

class DocsSearch {
      constructor(settings) {
        this.settings = settings || {};
        this.searchTimeout = null;
        this.SEARCH_DELAY = this.settings.searchDelay || 300;
        this.highlightColor = this.settings.highlightColor || '#fff8c5';
        this.containerSelectors = this.settings.selectors || [
            '.betterdocs-toc',
            '.betterdocs-sidebar',
            '.betterdocs-search-layout-1',
            '.betterdocs-sidebar-layout-6',
            '#betterdocs-search-form'
        ];
        
        this.advancedSearchOpen = false;
        this.selectedCategory = '';
        this.selectedDateFilter = '';
        this.selectedTags = [];
        
        this.init();
    }

    init() {
        console.log('BetterDocs Search Pro: Инициализация...');
        this.addSearchUI();
        this.bindEvents();
    }

    toggleAdvancedSearch() {
        this.advancedSearchOpen = !this.advancedSearchOpen;
        const advancedSearch = document.querySelector('.bd-crosspage-search .advanced-search-filters');
        if (advancedSearch) {
            advancedSearch.style.display = this.advancedSearchOpen ? 'block' : 'none';
        }
        
        const btn = document.querySelector('.bd-crosspage-search .advanced-search-btn');
        if (btn) {
            btn.classList.toggle('active', this.advancedSearchOpen);
        }
    }

    addSearchUI() {
        const container = this.findContainer();
        if (!container) {
            console.log('BetterDocs Search Pro: Контейнер не найден, повторная попытка...');
            setTimeout(() => this.addSearchUI(), 500);
            return;
        }

        if (container.querySelector('.bd-crosspage-search')) {
            console.log('BetterDocs Search Pro: Интерфейс уже существует');
            return;
        }
 // не работает расширенный поиск
        const searchHTML = `
            <div class="bd-crosspage-search bd-search-container">
                <div class="search-header">
                    <input type="text" placeholder="${this.translate('Поиск по всей документации...')}" class="search-input">
                    <button type="button" class="advanced-search-btn">${this.translate('Расширенный поиск')}</button>
                    <div class="search-loading">
                        <svg width="16" height="16" viewBox="0 0 38 38" xmlns="http://www.w3.org/2000/svg" stroke="#999">
                            <g fill="none" fill-rule="evenodd">
                                <g transform="translate(1 1)" stroke-width="2">
                                    <circle stroke-opacity=".5" cx="18" cy="18" r="18"/>
                                    <path d="M36 18c0-9.94-8.06-18-18-18">
                                        <animateTransform attributeName="transform" type="rotate" from="0 18 18" to="360 18 18" dur="1s" repeatCount="indefinite"/>
                                    </path>
                                </g>
                            </g>
                        </svg>
                    </div>
                </div>
                
                <div class="advanced-search-filters" style="display:none">
                    <div class="filter-group">
                        <label>${this.translate('Категория:')}</label>
                        <select class="category-filter">
                            <option value="">${this.translate('Все категории')}</option>
                            ${this.getCategoryOptions()}
                        </select>
                    </div>
                    
                    <div class="filter-group">
                        <label>${this.translate('Дата:')}</label>
                        <select class="date-filter">
                            <option value="">${this.translate('Любое время')}</option>
                            <option value="today">${this.translate('Сегодня')}</option>
                            <option value="week">${this.translate('За неделю')}</option>
                            <option value="month">${this.translate('За месяц')}</option>
                            <option value="year">${this.translate('За год')}</option>
                        </select>
                    </div>
                    
                    <div class="filter-group">
                        <label>${this.translate('Метки:')}</label>
                        <div class="tags-container">
                            <input type="text" class="tags-input" placeholder="${this.translate('Введите метки...')}">
                            <div class="selected-tags"></div>
                        </div>
                    </div>
                    
                    <button type="button" class="apply-filters-btn">${this.translate('Применить фильтры')}</button>
                </div>
                
                <div class="search-results" style="display:none"></div>
                <div class="search-status" style="display:none"></div>
            </div>
        `;

        container.insertAdjacentHTML('afterbegin', searchHTML);
        console.log('BetterDocs Search Pro: Интерфейс успешно добавлен');
    }
   // не работает
    getCategoryOptions() {
        //  загрузить категории через AJAX  // не работает
        return `
            <option value="it999instrukcii-po-katalogu-uslug999">${this.translate('Инструменты сервиса')}</option>
            <option value="dolzhnostnye-obyazannosti">${this.translate('Справочная информация')}</option>
            <option value="informaciya-dlya-sotrudnikov">${this.translate('Для сотрудников')}</option>
        `;
    }

    bindEvents() {
        document.addEventListener('click', (e) => {
            const advancedBtn = e.target.closest('.advanced-search-btn');
            const applyBtn = e.target.closest('.apply-filters-btn');
            const removeTag = e.target.closest('.remove-tag');
            
            if (advancedBtn) {
                this.toggleAdvancedSearch();
            }
            
            if (applyBtn) {
                this.applyFilters();
            }
            
            if (removeTag) {
                const tagIndex = Array.from(removeTag.parentNode.parentNode.children).indexOf(removeTag.parentNode);
                this.selectedTags.splice(tagIndex, 1);
                this.updateSelectedTagsDisplay();
            }
        });

        const searchInput = document.querySelector('.bd-crosspage-search .search-input');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.handleSearchInput(e.target.value);
            });
            
            searchInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    this.performSearch(e.target.value);
                }
            });
        }
        
        const tagsInput = document.querySelector('.bd-crosspage-search .tags-input');
        if (tagsInput) {
            tagsInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    if (tagsInput.value.trim()) {
                        this.selectedTags.push(tagsInput.value.trim());
                        tagsInput.value = '';
                        this.updateSelectedTagsDisplay();
                    }
                }
            });
        }
    }

    applyFilters() {
        const categoryFilter = document.querySelector('.bd-crosspage-search .category-filter');
        const dateFilter = document.querySelector('.bd-crosspage-search .date-filter');
        
        if (categoryFilter) this.selectedCategory = categoryFilter.value;
        if (dateFilter) this.selectedDateFilter = dateFilter.value;
        
        const currentQuery = document.querySelector('.bd-crosspage-search .search-input')?.value;
        if (currentQuery) {
            this.performSearch(currentQuery);
        }
    }

    updateSelectedTagsDisplay() {
        const tagsContainer = document.querySelector('.bd-crosspage-search .selected-tags');
        if (!tagsContainer) return;
        
        tagsContainer.innerHTML = '';
        this.selectedTags.forEach((tag, index) => {
            const tagElement = document.createElement('span');
            tagElement.className = 'tag';
            tagElement.textContent = tag;
            
            const removeBtn = document.createElement('span');
            removeBtn.className = 'remove-tag';
            removeBtn.innerHTML = ' &times;';
            removeBtn.addEventListener('click', () => {
                this.selectedTags.splice(index, 1);
                this.updateSelectedTagsDisplay();
            });
            
            tagElement.appendChild(removeBtn);
            tagsContainer.appendChild(tagElement);
        });
    }

    handleSearchInput(query) {
        clearTimeout(this.searchTimeout);
        
        if (query.trim().length < 2) {
            this.hideResults();
            return;
        }
        
        this.showLoading(true);
        
        this.searchTimeout = setTimeout(() => {
            this.performSearch(query);
        }, this.SEARCH_DELAY);
    }

    async performSearch(query) {
        if (!query || query.trim().length < 2) {
            this.hideResults();
            return;
        }

        this.showLoading(true);
        
        try {
            const results = await this.searchViaAjax(query);
            this.displayResults(results, query);
        } catch (error) {
            console.error('Ошибка поиска:', error);
            this.updateStatus(this.translate('Поиск не удался. Попробуйте ещё раз'), 'error');
        } finally {
            this.showLoading(false);
        }
    }

    async searchViaAjax(query) {
        try {
            const params = {
                action: 'betterdocs_search',
                query: query,
                nonce: this.settings.nonce,
                page: 1,
                per_page: 10
            };
            
            if (this.selectedCategory) params.category = this.selectedCategory;
            if (this.selectedDateFilter) params.date_filter = this.selectedDateFilter;
            if (this.selectedTags.length > 0) params.tags = this.selectedTags;
            
            const response = await fetch(this.settings.ajaxUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: new URLSearchParams(params)
            });
            
            if (!response.ok) {
                throw new Error('Сетевой ответ был неудовлетворительным.');
            }
            
            const data = await response.json();
            
            if (data.success) {
                return data.data.results;
            } else {
                throw new Error(data.data || 'Неизвестная ошибка');
            }
        } catch (error) {
            console.error('Ошибка AJAX-поиска:', error);
            return [];
        }
    }

    displayResults(results, query) {
        const resultsContainer = document.querySelector('.bd-crosspage-search .search-results');
        const statusElement = document.querySelector('.bd-crosspage-search .search-status');
        
        if (!resultsContainer || !statusElement) return;
        
        resultsContainer.innerHTML = '';
        statusElement.style.display = 'block';
        
        if (results.length === 0) {
            resultsContainer.style.display = 'block';
            resultsContainer.innerHTML = `<div class="no-results">${this.translate('Результаты не найдены')}</div>`;
            statusElement.textContent = this.translate('Результаты не найдены: ') + query;
            statusElement.style.color = '#ff6b6b';
            return;
        }
        
        resultsContainer.style.display = 'block';
        statusElement.textContent = `${results.length} ${this.translate('результатов найдено для:')} "${query}"`;
        statusElement.style.color = '#666';
        
        results.slice(0, 10).forEach(result => {
            const excerpt = this.highlightText(result.excerpt, query);
            const category = this.getCategory(result.url);
            
            const resultHTML = `
                <div class="result-item">
                    <div class="result-header">
                        <img src="${this.getFaviconUrl(result.url)}" class="result-favicon" alt="">
                        <a href="${result.url}" class="result-title">${this.highlightText(result.title, query)}</a>
                        <span class="result-category">${category}</span>
                    </div>
                    <div class="result-context">${excerpt}</div>
                    ${result.date ? `<div class="result-date">${result.date}</div>` : ''}
                    ${result.tags && result.tags.length ? `
                        <div class="result-tags">
                            ${result.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
                        </div>
                    ` : ''}
                </div>
            `;
            
            resultsContainer.insertAdjacentHTML('beforeend', resultHTML);
        });
    }

    highlightText(text, query) {
        if (!query || !text) return text;
        
        const queryTerms = query.split(/\s+/).filter(term => term.length > 1);
        let highlighted = text;
        
        queryTerms.forEach(term => {
            const regex = new RegExp(`(${this.escapeRegExp(term)})`, 'gi');
            highlighted = highlighted.replace(regex, '<span class="highlight">$1</span>');
        });
        
        return highlighted;
    }

    escapeRegExp(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    getFaviconUrl(url) {
        try {
            const domain = new URL(url).origin;
            return `${domain}/favicon.ico`;
        } catch {
            return 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA1MTIgNTEyIj48cGF0aCBmaWxsPSIjY2NjIiBkPSJNNDk2IDEwNEgxNkMtNy4yIDEwNCAxNiA4MC44IDE2IDY0czcuMi0yNCAyNC0yNGg0ODBjOC44IDAgMTYgNy4yIDE2IDE2cy03LjIgMTYtMTYgMTZ6bTAgMjU2SDE2Yy04LjggMC0xNi03LjItMTYtMTZzNy4yLTE2IDE2LTE2aDQ4MGM4LjggMCAxNiA3LjIgMTYgMTZzLTcuMiAxNi0xNiAxNnptMC0xMjhIMTZjLTguOCAwLTE2LTcuMi0xNi0xNnM3LjItMTYgMTYtMTZoNDgwYzguOCAwIDE2IDcuMiAxNiAxNnMtNy4yIDE2LTE2IDE2eiIvPjwvc3ZnPg==';
        }
    }

     getCategory(categories) {
        if (!categories || categories.length === 0) {
            return this.translate('Документация');
        }
        
        // Возвращаем первую категорию (можно изменить логику)
        return categories[0];
    }

    async displayResults(results, query) {
        const resultsContainer = document.querySelector('.bd-crosspage-search .search-results');
        const statusElement = document.querySelector('.bd-crosspage-search .search-status');
        
        if (!resultsContainer || !statusElement) return;
        
        resultsContainer.innerHTML = '';
        statusElement.style.display = 'block';
        
        if (results.length === 0) {
            resultsContainer.style.display = 'block';
            resultsContainer.innerHTML = `<div class="no-results">${this.translate('Результаты не найдены')}</div>`;
            statusElement.textContent = this.translate('Результаты не найдены: ') + query;
            statusElement.style.color = '#ff6b6b';
            return;
        }
        
        resultsContainer.style.display = 'block';
        statusElement.textContent = `${results.length} ${this.translate('результатов найдено для:')} "${query}"`;
        statusElement.style.color = '#666';
        
        // Обрабатываем результаты
        for (const result of results.slice(0, 10)) {
            const excerpt = this.highlightText(result.excerpt, query);
            const category = this.getCategory(result.categories);
            
            const resultHTML = `
                <div class="result-item">
                    <div class="result-header">
                        <img src="${this.getFaviconUrl(result.url)}" class="result-favicon" alt="">
                        <a href="${result.url}" class="result-title">${this.highlightText(result.title, query)}</a>
                        <span class="result-category">${category}</span>
                    </div>
                    <div class="result-context">${excerpt}</div>
                    ${result.date ? `<div class="result-date">${result.date}</div>` : ''}
                    ${result.tags && result.tags.length ? `
                        <div class="result-tags">
                            ${result.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
                        </div>
                    ` : ''}
                </div>
            `;
            
            resultsContainer.insertAdjacentHTML('beforeend', resultHTML);
        }
    }

    showLoading(show) {
        const loading = document.querySelector('.bd-crosspage-search .search-loading');
        if (loading) {
            loading.classList.toggle('active', show);
        }
    }

    updateStatus(message, type = 'info') {
        const statusElement = document.querySelector('.bd-crosspage-search .search-status');
        if (statusElement) {
            statusElement.textContent = message;
            statusElement.style.display = 'block';
            statusElement.style.color = type === 'error' ? '#ff6b6b' : '#666';
        }
    }

    hideResults() {
        const results = document.querySelector('.bd-crosspage-search .search-results');
        const status = document.querySelector('.bd-crosspage-search .search-status');
        
        if (results) results.style.display = 'none';
        if (status) status.style.display = 'none';
    }

    findContainer() {
        for (const selector of this.containerSelectors) {
            const container = document.querySelector(selector);
            if (container) return container;
        }
        return null;
    }

    translate(text) {
        return text;
    }
}