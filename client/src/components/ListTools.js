import { SORT_OPTIONS } from '../utils/sortList';

import styles from '../styles/Ingredients.module.css';

// The search box + sort dropdown above My Ingredients and My Recipes.
// It only shows the controls; the page keeps the values in its own state and does the filtering.
//
//   <ListTools what="ingredients" search={search} onSearch={setSearch}
//              sortBy={sortBy} onSort={setSortBy} />
const ListTools = ({ what, search, onSearch, sortBy, onSort }) => (
    <div className={styles.tools}>
        <input
            className={styles.searchBox}
            type="search"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={`Search my ${what}`}
            aria-label={`Search my ${what}`}
            autoComplete="off"
        />
        <select
            className={styles.sortSelect}
            value={sortBy}
            onChange={(e) => onSort(e.target.value)}
            aria-label={`Sort my ${what}`}
        >
            {SORT_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
            ))}
        </select>
    </div>
);

export default ListTools;
