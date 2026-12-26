import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { useServerReachable } from './connection';
import needsConnection from './needsConnection';

// Tapping ☆ / ★ on My Foods and My Recipes. Shared, so both lists behave the same.
//
//   const toggleFavorite = useFavoriteToggle({ apiPath: '/api/recipes', listKey: 'recipes', updateData });
//   <FavoriteStar item={recipe} onToggle={toggleFavorite} />
//
//   apiPath:    the list's server address; the star is saved at `${apiPath}/<id>/favorite`
//   listKey:    where the list sits in the server's answer ({ recipes: [...] } -> 'recipes')
//   updateData: from useCachedFetch, to change the list on screen and the saved copy
//
// The star changes right away ("optimistic"), THEN the server is told.
// If the server says no, the star goes back and a message says why.
// Needs a connection (the favourite is saved on the server, so every device sees it).
const useFavoriteToggle = ({ apiPath, listKey, updateData }) => {
    const { authFetch } = useAuth();
    const online = useServerReachable();

    // Change one item's star in the list on screen (and in the copy saved on the phone)
    const setStar = (id, favorite) => {
        updateData((current) => ({
            ...current,
            [listKey]: current[listKey].map((item) => (item._id === id ? { ...item, favorite } : item)),
        }));
    };

    return async (item) => {
        if (!online) {
            needsConnection('Pinning a favourite needs a connection.');
            return;
        }
        const favorite = !item.favorite;
        setStar(item._id, favorite);
        try {
            const res = await authFetch(`${apiPath}/${item._id}/favorite`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ favorite }),
            });
            const answer = await res.json();
            if (!res.ok) throw new Error(answer.message || 'Could not save the favourite.');
        } catch (err) {
            setStar(item._id, !favorite); // put it back
            toast.error(err.message);
        }
    };
};

export default useFavoriteToggle;
