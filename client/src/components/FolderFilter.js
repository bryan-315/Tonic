import { NO_FOLDER, folderOptions } from '../utils/folders';

import styles from '../styles/IngredientPicker.module.css';

// The folder dropdown under the search box in the food pickers.
// `filter` comes from useFolderFilter() (see utils/useFolderFilter.js).
// People who don't use folders never see it.
const FolderFilter = ({ filter }) => {
    if (filter.folders.length === 0) return null;

    return (
        <select
            className={`${styles.search} ${styles.folderFilter}`}
            value={filter.folderId}
            onChange={(e) => filter.setFolderId(e.target.value)}
            aria-label="Show foods from"
        >
            <option value="">All foods</option>
            {folderOptions(filter.folders).map((option) => (
                <option key={option.id} value={option.id}>📁 {option.label}</option>
            ))}
            <option value={NO_FOLDER}>Not in a folder</option>
        </select>
    );
};

export default FolderFilter;
