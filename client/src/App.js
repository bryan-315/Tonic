// Imports for React and other libraries
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

// Page imports
import Home from './pages/Home';
import About from './pages/About';
// Users
import Login from './pages/Login';
import Signup from './pages/Signup';
// Foods (called "ingredients" in the code, see CLAUDE.md)
import MyIngredients from './pages/MyIngredients';
import CreateIngredient from './pages/CreateIngredient';
import EditIngredient from './pages/EditIngredient';
// Recipes
import MyRecipes from './pages/MyRecipes';
import CreateRecipe from './pages/CreateRecipe';
import EditRecipe from './pages/EditRecipe';
import RecipePage from './pages/RecipePage';
// Diary and settings
import Diary from './pages/Diary';
import Progress from './pages/Progress';
import Settings from './pages/Settings';
import Account from './pages/Account';
import NotFound from './pages/NotFound';
import SharedPage from './pages/SharedPage';

// Component imports
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Footer from './components/Footer';
import OfflineBar from './components/OfflineBar';
import MovedNotice from './components/MovedNotice';
import RecipeColors from './components/RecipeColors';

//Style imports
import layout from "./styles/Layout.module.css";


// "Ingredients" were renamed "Foods" on screen (2026-12-17), so their addresses moved
// from /ingredients... to /foods... An old address (a bookmark, a page left open in the
// installed app) forwards to the new one: /ingredients/123/edit -> /foods/123/edit.
// replace: the old address is swapped out of the history, so Back doesn't bounce you to it.
const RenamedToFoods = () => {
    const { pathname } = useLocation();
    return <Navigate to={pathname.replace(/^\/ingredients/, '/foods')} replace />;
};

const App = () => {
    return (
        <Router>
            <Sidebar />
            <Toaster 
            position='top-center'
            toastOptions={{
                duration: 4000,
                // Theme colours (from colors.css), so pop-ups match Light and Dark
                style: {
                    background: 'var(--toast-bg)',
                    color: 'var(--text)',
                    border: '1px solid var(--toast-border)',
                },
                // The little ✓ / ✕ circle: coloured fill, with the tick in the pop-up's colour
                success: { iconTheme: { primary: 'var(--success)', secondary: 'var(--toast-bg)' } },
                error: { iconTheme: { primary: 'var(--error)', secondary: 'var(--toast-bg)' } },
            }}
            />
            <div className={layout.container}>
                {/* "Offline: showing saved data." (only shows while the server can't be reached) */}
                <OfflineBar />
                {/* "Tonic has moved" (only shows on the old address) */}
                <MovedNotice />
                <Navbar />
                <main className={layout.mainContent}>
                    <Routes>
                        <Route path='/' element={<Home />} />
                        <Route path='/about' element={<About />} />
                        {/* Users */}
                        <Route path='/login' element={<Login />} />
                        <Route path='/signup' element={<Signup />} />
                        {/* Diary: /diary is today, /diary/2026-11-23 is that day */}
                        <Route path='/diary' element={<Diary />} />
                        <Route path='/diary/:date' element={<Diary />} />
                        {/* Graphs of the diary */}
                        <Route path='/progress' element={<Progress />} />
                        <Route path='/settings' element={<Settings />} />
                        <Route path='/account' element={<Account />} />
                        {/* A shared link: anyone can look, with or without an account */}
                        <Route path='/share/:code' element={<SharedPage />} />
                        {/* Foods ("ingredients" in the code) */}
                        <Route path='/foods' element={<MyIngredients />} />
                        <Route path='/foods/new' element={<CreateIngredient />} />
                        <Route path='/foods/:id/edit' element={<EditIngredient />} />
                        {/* The old addresses: /ingredients and anything under it ("/*") */}
                        <Route path='/ingredients/*' element={<RenamedToFoods />} />
                        {/* Recipes. A route without a path wraps the ones inside it: they
                            all get the recipe colour. */}
                        <Route element={<RecipeColors />}>
                            <Route path='/recipes' element={<MyRecipes />} />
                            <Route path='/recipes/new' element={<CreateRecipe />} />
                            {/* React Router picks the most specific match, so "/recipes/new" above
                                still wins over ":id" (it won't think "new" is a recipe ID) */}
                            <Route path='/recipes/:id' element={<RecipePage />} />
                            <Route path='/recipes/:id/edit' element={<EditRecipe />} />
                        </Route>
                        {/* "*" matches any other address: show a friendly "not found" page */}
                        <Route path='*' element={<NotFound />} />
                    </Routes>
                </main>
                <Footer />
            </div>
        </Router>
    );
}

export default App;