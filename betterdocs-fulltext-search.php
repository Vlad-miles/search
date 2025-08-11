<?php
/**
 * Plugin Name: BetterDocs Search Pro
 * Description: Расширенный полнотекстовый поиск для BetterDocs с использованием базы данных
 * Version: 1.0.0
 */

defined('ABSPATH') || exit;

class BetterDocsFullTextSearchPro {
    private static $instance = null;
    
    public static function get_instance() {
        if (null === self::$instance) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    public function __construct() {
        // Действия для фронтенда
        add_action('wp_enqueue_scripts', [$this, 'enqueue_assets']);
        add_action('wp_footer', [$this, 'ensure_search_display'], 100);
        
        // Действия для админки
        add_action('admin_menu', [$this, 'add_admin_menu']);
        add_action('admin_init', [$this, 'register_settings']);
        add_action('admin_init', [$this, 'maybe_create_fulltext_index']);
        
        // Обработка AJAX запросов
        add_action('wp_ajax_betterdocs_search', [$this, 'handle_search_request']);
        add_action('wp_ajax_nopriv_betterdocs_search', [$this, 'handle_search_request']);
    }

    // Проверка и создание полнотекстового индекса
    public function maybe_create_fulltext_index() {
        global $wpdb;
        
        $index_exists = $wpdb->get_var("
            SELECT COUNT(1) IndexIsThere 
            FROM INFORMATION_SCHEMA.STATISTICS 
            WHERE table_schema=DATABASE() 
            AND table_name='{$wpdb->posts}' 
            AND index_name='ft_betterdocs_search'
        ");
        
        if (!$index_exists) {
            $wpdb->query("
                ALTER TABLE {$wpdb->posts} 
                ADD FULLTEXT INDEX ft_betterdocs_search (post_title, post_content)
            ");
        }
    }

    // Подключение CSS и JS
    public function enqueue_assets() {
        if ($this->is_betterdocs_page()) {
            // CSS
            wp_enqueue_style(
                'betterdocs-fulltext-search',
                plugin_dir_url(__FILE__) . 'assets/css/fulltext-search.css',
                [],
                filemtime(plugin_dir_path(__FILE__) . 'assets/css/fulltext-search.css')
            );

            // JS
            wp_enqueue_script(
                'betterdocs-fulltext-search',
                plugin_dir_url(__FILE__) . 'assets/js/fulltext-search.js',
                ['jquery', 'wp-i18n'],
                filemtime(plugin_dir_path(__FILE__) . 'assets/js/fulltext-search.js'),
                true
            );

            // Локализация настроек
            wp_localize_script('betterdocs-fulltext-search', 'betterdocsSearchSettings', [
                'baseUrl' => home_url(),
                'ajaxUrl' => admin_url('admin-ajax.php'),
                'nonce' => wp_create_nonce('betterdocs_search_nonce'),
                'searchDelay' => get_option('betterdocs_search_delay', 300),
                'highlightColor' => get_option('betterdocs_search_highlight_color', '#fff8c5'),
                'selectors' => $this->get_container_selectors()
            ]);

            wp_set_script_translations('betterdocs-fulltext-search', 'betterdocs-search-pro');
        }
    }

    // Проверка, что это страница документации
    private function is_betterdocs_page() {
        global $post;
        return (function_exists('betterdocs') && 
               (is_post_type_archive('docs') || 
                (is_singular() && $post->post_type === 'docs') ||
                has_shortcode($post->post_content, 'betterdocs')));
    }

    // Получение селекторов контейнеров для поиска
    private function get_container_selectors() {
        $selectors = get_option('betterdocs_search_container_selectors', []);
        
        if (empty($selectors)) {
            $selectors = [
                '.betterdocs-toc',
                '.betterdocs-sidebar',
                '.betterdocs-search-layout-1',
                '.betterdocs-sidebar-layout-6',
                '#betterdocs-search-form'
            ];
        }
        
        return $selectors;
    }

    // Обеспечение отображения поиска на фронтенде
    public function ensure_search_display() {
        if ($this->is_betterdocs_page()) {
            echo '<script>
                if (typeof DocsSearch === "undefined") {
                    console.error("BetterDocs Search: Основной скрипт не загрузился");
                } else if (!document.querySelector(".bd-crosspage-search")) {
                    console.warn("BetterDocs Search: Автоматическая инициализация поиска");
                    new DocsSearch(window.betterdocsSearchSettings).init();
                }
            </script>';
        }
    }
 //  НЕ РАБОТАЕТ
    // Добавление меню в админке Появляется НО НЕ РАБОТАЕТ
public function add_admin_menu() {
    add_menu_page(
        __('Настройки поиска BetterDocs', 'betterdocs-search-pro'),
        __('BetterDocs Search', 'betterdocs-search-pro'),
        'manage_options',
        'betterdocs-search-settings',
        [$this, 'render_settings_page'],
        'dashicons-search',
        80
    );
    
    //  подменю BetterDocs
    add_submenu_page(
        'betterdocs-settings',
        __('Настройки поиска BetterDocs', 'betterdocs-search-pro'),
        __('Настройки поиска', 'betterdocs-search-pro'),
        'manage_options',
        'betterdocs-search-settings',
        [$this, 'render_settings_page']
    );
}

    // Регистрация настроек плагина
    public function register_settings() {
        register_setting('betterdocs_search_settings', 'betterdocs_search_delay');
        register_setting('betterdocs_search_settings', 'betterdocs_search_highlight_color');
        register_setting('betterdocs_search_settings', 'betterdocs_search_container_selectors');
    }

    // Отображение страницы настроек
    public function render_settings_page() {
        ?>
        <div class="wrap">
            <h1><?php _e('Настройки поиска BetterDocs', 'betterdocs-search-pro'); ?></h1>
            
            <form method="post" action="options.php">
                <?php settings_fields('betterdocs_search_settings'); ?>
                <?php do_settings_sections('betterdocs_search_settings'); ?>
                
                <table class="form-table">
                    <tr valign="top">
                        <th scope="row"><?php _e('Задержка поиска (мс)', 'betterdocs-search-pro'); ?></th>
                        <td>
                            <input type="number" name="betterdocs_search_delay" value="<?php echo esc_attr(get_option('betterdocs_search_delay', 300)); ?>" />
                        </td>
                    </tr>
                    
                    <tr valign="top">
                        <th scope="row"><?php _e('Цвет выделения', 'betterdocs-search-pro'); ?></th>
                        <td>
                            <input type="color" name="betterdocs_search_highlight_color" value="<?php echo esc_attr(get_option('betterdocs_search_highlight_color', '#fff8c5')); ?>" />
                        </td>
                    </tr>
                    
                    <tr valign="top">
                        <th scope="row"><?php _e('Селекторы контейнеров', 'betterdocs-search-pro'); ?></th>
                        <td>
                            <textarea name="betterdocs_search_container_selectors" rows="5" cols="50"><?php 
                                echo esc_textarea(implode("\n", get_option('betterdocs_search_container_selectors', []))); 
                            ?></textarea>
                            <p class="description"><?php _e('По одному селектору на строку', 'betterdocs-search-pro'); ?></p>
                        </td>
                    </tr>
                </table>
                
                <?php submit_button(); ?>
            </form>
        </div>
        <?php
    }

    // Обработка AJAX-запросов поиска
    public function handle_search_request() {
        check_ajax_referer('betterdocs_search_nonce', 'nonce');
        
        $query = isset($_POST['query']) ? sanitize_text_field($_POST['query']) : '';
        $page = isset($_POST['page']) ? intval($_POST['page']) : 1;
        $per_page = isset($_POST['per_page']) ? intval($_POST['per_page']) : 10;
        $category = isset($_POST['category']) ? sanitize_text_field($_POST['category']) : '';
        $date_filter = isset($_POST['date_filter']) ? sanitize_text_field($_POST['date_filter']) : '';
        $tags = isset($_POST['tags']) ? array_map('sanitize_text_field', (array)$_POST['tags']) : [];
        
        if (empty($query)) {
            wp_send_json_error(__('Пустой поисковый запрос', 'betterdocs-search-pro'));
        }
        
        $results = $this->perform_search($query, $page, $per_page, $category, $date_filter, $tags);
        
        wp_send_json_success([
            'results' => $results,
            'total' => count($results),
            'page' => $page,
            'per_page' => $per_page
        ]);
    }
    
    // Выполнение поиска через БД
    private function perform_search($query, $page, $per_page, $category = '', $date_filter = '', $tags = []) {
        global $wpdb;
        
        // Подготовка параметров
        $offset = ($page - 1) * $per_page;
        $search_terms = $this->prepare_search_terms($query);
        
        // Базовый SQL запрос с JOIN для категорий
        $sql = "SELECT 
            p.ID, 
            p.post_title, 
            p.post_content,
            p.post_date,
            GROUP_CONCAT(DISTINCT t.name ORDER BY tt.parent ASC SEPARATOR ', ') as categories,
            GROUP_CONCAT(DISTINCT tagt.name SEPARATOR ', ') as tags,
            MATCH(p.post_title, p.post_content) AGAINST(%s IN BOOLEAN MODE) as relevance
        FROM {$wpdb->posts} p
        LEFT JOIN {$wpdb->term_relationships} tr ON p.ID = tr.object_id
        LEFT JOIN {$wpdb->term_taxonomy} tt ON tr.term_taxonomy_id = tt.term_taxonomy_id AND tt.taxonomy = 'doc_category'
        LEFT JOIN {$wpdb->terms} t ON tt.term_id = t.term_id
        LEFT JOIN {$wpdb->term_relationships} tagtr ON p.ID = tagtr.object_id
        LEFT JOIN {$wpdb->term_taxonomy} tagtt ON tagtr.term_taxonomy_id = tagtt.term_taxonomy_id AND tagtt.taxonomy = 'doc_tag'
        LEFT JOIN {$wpdb->terms} tagt ON tagtt.term_id = tagt.term_id
        WHERE 
            p.post_type = 'docs' AND 
            p.post_status = 'publish' AND
            MATCH(p.post_title, p.post_content) AGAINST(%s IN BOOLEAN MODE)";
        
        $params = [$search_terms, $search_terms];
        
        // Добавление фильтра по категории
        if (!empty($category)) {
            $sql .= " AND t.slug = %s";
            $params[] = $category;
        }
        
        // Добавление фильтра по дате
        if (!empty($date_filter)) {
            $date_range = $this->get_date_range($date_filter);
            if ($date_range) {
                $sql .= " AND p.post_date >= %s AND p.post_date <= %s";
                $params[] = $date_range['start'];
                $params[] = $date_range['end'];
            }
        }
        
        // Добавление фильтра по меткам
        if (!empty($tags)) {
            $placeholders = implode(',', array_fill(0, count($tags), '%s'));
            $sql .= " AND tagt.slug IN ($placeholders)";
            $params = array_merge($params, $tags);
        }
        
        // Добавление сортировки и лимитов
        $sql .= " GROUP BY p.ID ORDER BY relevance DESC LIMIT %d, %d";
        $params[] = $offset;
        $params[] = $per_page;
        
        // Подготовка и выполнение запроса
        $prepared = $wpdb->prepare($sql, $params);
        $posts = $wpdb->get_results($prepared);
        
        // Форматирование результатов
        $results = [];
        foreach ($posts as $post) {
            $results[] = [
                'id' => $post->ID,
                'title' => $post->post_title,
                'url' => get_permalink($post->ID),
                'excerpt' => $this->prepare_excerpt($post->post_content, $query),
                'score' => $post->relevance,
                'date' => date('Y-m-d', strtotime($post->post_date)),
                'categories' => $post->categories ? explode(', ', $post->categories) : [],
                'tags' => $post->tags ? explode(', ', $post->tags) : []
            ];
        }
        
        return $results;
    }
    
    // Подготовка поисковых терминов для FULLTEXT
    private function prepare_search_terms($query) {
        $terms = explode(' ', $query);
        $prepared = [];
        
        foreach ($terms as $term) {
            $term = trim($term);
            if (!empty($term)) {
                $prepared[] = "+{$term}*";
            }
        }
        
        return implode(' ', $prepared);
    }
    
    // Подготовка отрывка с подсветкой
    private function prepare_excerpt($content, $query) {
        $text = wp_strip_all_tags($content);
        $excerpt = wp_trim_words($text, 30);
        
        // Простая подсветка
        foreach (explode(' ', $query) as $term) {
            $term = trim($term);
            if (!empty($term)) {
                $excerpt = preg_replace(
                    "/(" . preg_quote($term, '/') . ")/i",
                    '<span class="highlight">$1</span>',
                    $excerpt
                );
            }
        }
        
        return $excerpt;
    }
     //  НЕ РАБОТАЕТ
    // Получение диапазона дат для фильтра
    private function get_date_range($filter) {
        $today = date('Y-m-d 23:59:59');
        switch ($filter) {
            case 'today':
                return [
                    'start' => date('Y-m-d 00:00:00'),
                    'end' => $today
                ];
            case 'week':
                return [
                    'start' => date('Y-m-d 00:00:00', strtotime('-1 week')),
                    'end' => $today
                ];
            case 'month':
                return [
                    'start' => date('Y-m-d 00:00:00', strtotime('-1 month')),
                    'end' => $today
                ];
            case 'year':
                return [
                    'start' => date('Y-m-d 00:00:00', strtotime('-1 year')),
                    'end' => $today
                ];
            default:
                return null;
        }
    }
}

BetterDocsFullTextSearchPro::get_instance();