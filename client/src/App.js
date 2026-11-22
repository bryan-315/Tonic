// Imports for React and other libraries
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

// Page imports
import Home from './pages/Home';
import About from './pages/About';
// Users
import Login from './pages/Login';
import Signup from './pages/Signup';
// Ingredients
import MyIngredients from './pages/MyIngredients';
import CreateIngredient from './pages/CreateIngredient';
import EditIngredient from './pages/EditIngredient';
// Recipes
import MyRecipes from './pages/MyRecipes';
import CreateRecipe from './pages/CreateRecipe';
import EditRecipe from './pages/EditRecipe';
import RecipePage from './pages/RecipePage';
import NotFound from './pages/NotFound';

// Component imports
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Footer from './components/Footer';

//Style imports
import layout from "./styles/Layout.module.css";


const App = () => {
    return (
        <Router>
            <Sidebar />
            <Toaster 
            position='top-center'
            toastOptions={{ duration: 4000 }}
            />
            <div className={layout.container}>
                <Navbar />
                <main className={layout.mainContent}>
                    <Routes>
                        <Route path='/' element={<Home />} />
                        <Route path='/about' element={<About />} />
                        {/* Users */}
                        <Route path='/login' element={<Login />} />
                        <Route path='/signup' element={<Signup />} />
                        {/* Ingredients */}
                        <Route path='/ingredients' element={<MyIngredients />} />
                        <Route path='/ingredients/new' element={<CreateIngredient />} />
                        <Route path='/ingredients/:id/edit' element={<EditIngredient />} />
                        {/* Recipes */}
                        <Route path='/recipes' element={<MyRecipes />} />
                        <Route path='/recipes/new' element={<CreateRecipe />} />
                        {/* React Router picks the most specific match, so "/recipes/new" above
                            still wins over ":id" (it won't think "new" is a recipe ID) */}
                        <Route path='/recipes/:id' element={<RecipePage />} />
                        <Route path='/recipes/:id/edit' element={<EditRecipe />} />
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