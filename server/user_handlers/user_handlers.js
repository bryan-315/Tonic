// This file is for exporting handlers to the server.js file

const createUser = require("./createUser.js");
const logIn = require("./logIn.js");
const getMe = require("./getMe.js");
const changeUsername = require("./changeUsername.js");
const changeEmail = require("./changeEmail.js");
const changePassword = require("./changePassword.js");
const deleteAccount = require("./deleteAccount.js");


module.exports = {
    createUser,
    logIn,
    getMe,
    changeUsername,
    changeEmail,
    changePassword,
    deleteAccount,
}
