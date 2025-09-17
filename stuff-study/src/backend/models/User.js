const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const UserSchema = new Schema({
  email: { type: String, index: true },
  name: String,
  googleId: String
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);
