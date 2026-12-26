import { useState } from 'react';

import useCachedFetch from './useCachedFetch';
import { NO_FOLDER, folderPath, folderPathText, foodsAnywhereIn } from './folders';

// A custom hook: "show only the foods of this folder", for the panels where you pick foods
// (the recipe form and the diary). Used together with components/FolderFilter.js.
//
//   const folderFilter = useFolderFilter();
//   const shown = folderFilter.apply(foods);
//   <FolderFilter filter={folderFilter} />
//
// Returns:
//   folders:        the user's folders ([] while loading, or if they can't be loaded:
//                   picking foods must keep working without them)
//   folderId:       the chosen folder; '' = all foods, NO_FOLDER = "Not in a folder"
//   setFolderId(id)
//   apply(foods):   only the foods in the chosen folder and the folders inside it
//   nothingText(search): what to say when no food is left to show
//   reload():       get the folders again (e.g. after one was made in the food form)
const useFolderFilter = () => {
    // The copy saved on the phone first, so it works offline (see useCachedFetch.js)
    const { data, reload } = useCachedFetch('/api/folders');
    const folders = data ? data.folders : [];
    const [chosen, setFolderId] = useState('');

    // The chosen folder is gone (deleted on another device)? Then show all foods.
    const exists = chosen === NO_FOLDER || folderPath(folders, chosen).length > 0;
    const folderId = exists ? chosen : '';

    const apply = (foods) => (folderId ? foodsAnywhereIn(foods, folders, folderId) : foods);

    const nothingText = (search) => {
        const where = folderPathText(folders, folderId); // '' for all foods and "Not in a folder"
        const typed = search.trim();
        if (typed) return `No foods match "${typed}"${where && ` in ${where}`}.`;
        return folderId === NO_FOLDER ? 'Every food is in a folder.' : `No foods in ${where} yet.`;
    };

    return { folders, folderId, setFolderId, apply, nothingText, reload };
};

export default useFolderFilter;
