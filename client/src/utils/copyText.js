// Copy text, so it can be pasted somewhere else. Returns true if it worked.
// It can fail: browsers only allow it on https (and localhost), and may ask first.
const copyText = async (text) => {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (err) {
        return false;
    }
};

export default copyText;
