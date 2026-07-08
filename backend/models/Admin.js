import mongoose from 'mongoose';

const adminSchema = new mongoose.Schema({
    fullName: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true
    },
    password: {
        type: String,
        required: true
    },
    /** `admin` = main admin (full access); `sub_admin` = can moderate listings, no user/vendor removal or sub-admin management */
    role: {
        type: String,
        enum: ['admin', 'sub_admin'],
        default: 'admin'
    },
    profileImage: {
        type: String
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

export default mongoose.model('Admin', adminSchema); 