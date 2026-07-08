import React, { useContext, useState } from 'react'
import Title from '../components/Title'
import CartTotal from '../components/CartTotal'
import { ShopContext } from '../context/ShopContext'
import axios from 'axios'
import { toast } from 'react-toastify'

const PlaceOrder = () => {

    const [method, setMethod] = useState('cod');
    const { navigate, backendUrl, token, cartItems, setCartItems, getCartAmount, getShippingFee, products, user, setUser } = useContext(ShopContext);
    const [formData, setFormData] = useState({
        firstName: '',
        lastName: '',
        email: '',
        street: '',
        city: '',
        state: '',
        zipcode: '',
        country: '',
        phone: ''
    })

    const [deliveryInfo, setDeliveryInfo] = useState({
        deliveryAddress: '',
        deliveryLat: '',
        deliveryLng: '',
        deliveryDistanceKm: '',
        deliveryFee: '',
        calculating: false
    });

    const [deliveryError, setDeliveryError] = useState('');
    const [geoLocating, setGeoLocating] = useState(false);
    const [geoCoding, setGeoCoding] = useState(false);

    const buildAddressQuery = () => {
        const parts = [
            deliveryInfo.deliveryAddress,
            formData.street,
            formData.city,
            formData.state,
            formData.zipcode,
            formData.country
        ].map((p) => (p || '').trim()).filter(Boolean);
        return parts.join(', ');
    };

    const useBrowserLocation = () => {
        if (!navigator.geolocation) {
            toast.error('Your browser does not support location. Use "Look up from address" or enter coordinates under Advanced.');
            return;
        }
        setGeoLocating(true);
        setDeliveryError('');
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setDeliveryInfo((prev) => ({
                    ...prev,
                    deliveryLat: String(pos.coords.latitude),
                    deliveryLng: String(pos.coords.longitude)
                }));
                setGeoLocating(false);
                toast.success('Location captured. Tap "Calculate Delivery Fee" when ready.');
            },
            (err) => {
                setGeoLocating(false);
                toast.error(err.message || 'Could not access your location. Allow permission or use address lookup.');
            },
            { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 }
        );
    };

    const geocodeFromAddressFields = async () => {
        const query = buildAddressQuery();
        if (!query || query.length < 8) {
            toast.error('Fill in delivery address and at least city / state / country so we can find your location.');
            return;
        }
        setGeoCoding(true);
        setDeliveryError('');
        try {
            const { data } = await axios.post(
                `${backendUrl}/api/order/geocode-address`,
                { query },
                { headers: { token, 'Content-Type': 'application/json' } }
            );
            if (data.success && data.lat != null && data.lng != null) {
                setDeliveryInfo((prev) => ({
                    ...prev,
                    deliveryLat: String(data.lat),
                    deliveryLng: String(data.lng)
                }));
                toast.success(data.label ? `Found: ${data.label}` : 'Address located. Calculate delivery fee next.');
            } else {
                toast.error(data.message || 'Could not find that address');
            }
        } catch (err) {
            toast.error(err.response?.data?.message || err.message || 'Address lookup failed');
        } finally {
            setGeoCoding(false);
        }
    };

    const onChangeHandler = (event) => {
        const name = event.target.name
        const value = event.target.value
        setFormData(data => ({ ...data, [name]: value }))
    }

    const handleDeliveryChange = (e) => {
        const { name, value } = e.target;
        setDeliveryInfo(prev => ({ ...prev, [name]: value }));
    };

    const calculateDeliveryFee = async () => {
        setDeliveryInfo(prev => ({ ...prev, calculating: true }));
        setDeliveryError('');
        try {
            // Assume first product's seller for single-vendor cart
            const firstProduct = products.find(p => cartItems[p._id]?.quantity > 0);
            console.log('First product in cart:', firstProduct);
            let sellerId = null;
            if (firstProduct) {
                sellerId = firstProduct.sellerId || firstProduct.seller?._id || firstProduct.seller;
            }
            // Fallback: Try to fetch product details from backend if sellerId is missing
            if (!sellerId && firstProduct && firstProduct._id) {
                try {
                    const res = await axios.get(`${backendUrl}/api/product/product/${firstProduct._id}`);
                    const prod = res.data.product;
                    sellerId = prod.sellerId || prod.seller?._id || prod.seller;
                    if (sellerId) {
                        console.log('Fetched sellerId from backend:', sellerId);
                    }
                } catch (fetchErr) {
                    console.warn('Failed to fetch product for sellerId fallback:', fetchErr);
                }
            }
            if (!sellerId) {
                setDeliveryError('Seller info missing (no sellerId on product, even after backend fetch)');
                setDeliveryInfo(prev => ({ ...prev, calculating: false }));
                return;
            }
            const lat = Number(deliveryInfo.deliveryLat);
            const lng = Number(deliveryInfo.deliveryLng);
            if (Number.isNaN(lat) || Number.isNaN(lng)) {
                setDeliveryError('Set your delivery location first (current location, address lookup, or manual coordinates).');
                setDeliveryInfo((prev) => ({ ...prev, calculating: false }));
                return;
            }
            const res = await axios.post(backendUrl + '/api/order/calculate-delivery-fee', {
                sellerId,
                deliveryLat: lat,
                deliveryLng: lng
            });
            setDeliveryInfo(prev => ({
                ...prev,
                deliveryDistanceKm: res.data.distance,
                deliveryFee: res.data.fee,
                calculating: false
            }));
        } catch (err) {
            setDeliveryError('Failed to calculate delivery fee');
            setDeliveryInfo(prev => ({ ...prev, calculating: false }));
        }
    };

    const initPay = (order) => {
        const options = {
            key: import.meta.env.VITE_RAZORPAY_KEY_ID,
            amount: order.amount,
            currency: order.currency,
            name:'Order Payment',
            description:'Order Payment',
            order_id: order.id,
            receipt: order.receipt,
            handler: async (response) => {
                console.log(response)
                try {
                    
                    const { data } = await axios.post(backendUrl + '/api/order/verifyRazorpay',response,{headers:{token}})
                    if (data.success) {
                        navigate('/orders')
                        setCartItems({})
                    }
                } catch (error) {
                    console.log(error)
                    toast.error(error)
                }
            }
        }
        const rzp = new window.Razorpay(options)
        rzp.open()
    }

    const onSubmitHandler = async (event) => {
        event.preventDefault();
        // Prevent order if any delivery info is missing
        const latOk = deliveryInfo.deliveryLat !== '' && !Number.isNaN(Number(deliveryInfo.deliveryLat));
        const lngOk = deliveryInfo.deliveryLng !== '' && !Number.isNaN(Number(deliveryInfo.deliveryLng));
        if (
            !deliveryInfo.deliveryAddress ||
            !latOk ||
            !lngOk ||
            deliveryInfo.deliveryDistanceKm === '' ||
            deliveryInfo.deliveryFee === ''
        ) {
            toast.error('Complete your delivery address, set a location (or coordinates), and calculate the delivery fee before placing the order.');
            return;
        }
        try {
            if (!user || !user._id) {
                toast.error('Please login to place order');
                navigate('/login');
                return;
            }

            console.log('Cart Items:', cartItems);
            console.log('Products:', products);

            let orderItems = [];

            // Process cart items with new structure
            Object.entries(cartItems).forEach(([productId, itemData]) => {
                if (itemData.quantity > 0) {
                    const product = products.find(p => p._id === productId);
                    
                    if (product) {
                        console.log('Processing product:', {
                            id: product._id,
                            name: product.name,
                            quantity: itemData.quantity,
                            size: itemData.size
                        });

                        // Create order item with all necessary fields
                        const orderItem = {
                            _id: product._id,
                            name: product.name,
                            price: product.price,
                            quantity: itemData.quantity,
                            size: itemData.size,
                            description: product.description || '',
                            image: (() => {
                                // Get all possible image sources
                                const possibleImages = [
                                    product.image,
                                    product.imageUrl,
                                    Array.isArray(product.images) ? product.images[0] : product.images,
                                    Array.isArray(product.imageUrls) ? product.imageUrls[0] : product.imageUrls
                                ].filter(img => img && typeof img === 'string');

                                console.log('Available images for product:', {
                                    productId: product._id,
                                    images: possibleImages
                                });

                                const imageUrl = possibleImages[0];
                                if (!imageUrl) {
                                    console.warn('No valid image found for product:', product._id);
                                    return '/placeholder.png';
                                }

                                // If it's already a full URL, use it as is
                                if (imageUrl.startsWith('http') || imageUrl.startsWith('data:') || imageUrl.startsWith('blob:')) {
                                    return imageUrl;
                                }

                                // Otherwise, construct the full URL
                                const cleanPath = imageUrl.startsWith('/') ? imageUrl.substring(1) : imageUrl;
                                return `${backendUrl}/${cleanPath}`;
                            })()
                        };

                        console.log('Created order item:', orderItem);
                        orderItems.push(orderItem);
                    } else {
                        console.warn('Product not found:', productId);
                    }
                }
            });

            console.log('Final order items:', orderItems);

            if (orderItems.length === 0) {
                toast.error('Your cart is empty');
                return;
            }

            const subtotal = getCartAmount();
            const shippingFee = getShippingFee();
            const totalAmount = subtotal + shippingFee;

            const orderData = {
                userId: user._id,
                address: formData,
                items: orderItems,
                amount: totalAmount,
                // Delivery info
                deliveryAddress: deliveryInfo.deliveryAddress,
                deliveryLat: deliveryInfo.deliveryLat,
                deliveryLng: deliveryInfo.deliveryLng,
                deliveryDistanceKm: deliveryInfo.deliveryDistanceKm,
                deliveryFee: deliveryInfo.deliveryFee
            };

            console.log('Sending order data:', orderData);

            switch (method) {
                case 'cod':
                    const response = await axios.post(backendUrl + '/api/order/place', orderData, {
                        headers: {
                            token,
                            'Content-Type': 'application/json'
                        }
                    });
                    if (response.data.success) {
                        setCartItems({})
                        // Fetch latest user profile after order
                        try {
                            const profileRes = await axios.get(backendUrl + '/api/user/profile', {
                                headers: { token }
                            });
                            if (profileRes.data && profileRes.data.success) {
                                setUser(profileRes.data.user);
                                localStorage.setItem('user', JSON.stringify(profileRes.data.user));
                            }
                        } catch (err) {
                            // Ignore profile fetch errors
                        }
                        navigate('/orders')
                    } else {
                        toast.error(response.data.message)
                    }
                    break;

                case 'stripe':
                    const responseStripe = await axios.post(backendUrl + '/api/order/stripe', orderData, {
                        headers: {
                            token,
                            'Content-Type': 'application/json'
                        }
                    });
                    if (responseStripe.data.success) {
                        // Store breakdown in sessionStorage for Verify page
                        if (responseStripe.data.breakdown) {
                            sessionStorage.setItem('stripeBreakdown', JSON.stringify(responseStripe.data.breakdown));
                        }
                        const {session_url} = responseStripe.data
                        window.location.replace(session_url)
                    } else {
                        toast.error(responseStripe.data.message)
                    }
                    break;

                case 'razorpay':
                    const responseRazorpay = await axios.post(backendUrl + '/api/order/razorpay', orderData, {
                        headers: {
                            token,
                            'Content-Type': 'application/json'
                        }
                    });
                    if (responseRazorpay.data.success) {
                        initPay(responseRazorpay.data.order)
                    }
                    break;

                default:
                    break;
            }

        } catch (error) {
            console.log('Order error:', error.response?.data || error);
            toast.error(error.response?.data?.message || error.message || 'Failed to place order');
        }
    }

    return (
        <div className='border-t pt-14'>
            <div className='text-2xl mb-3'>
                <Title text1={'PLACE'} text2={'ORDER'} />
            </div>

            <div className='flex flex-col lg:flex-row gap-10'>
                <form onSubmit={onSubmitHandler} className='flex-1'>
                    <div className='flex flex-col gap-3'>
                        <input
                            type="text"
                            name='firstName'
                            value={formData.firstName}
                            onChange={onChangeHandler}
                            placeholder='First Name'
                            required
                            className='border px-3 py-2'
                        />
                        <input
                            type="text"
                            name='lastName'
                            value={formData.lastName}
                            onChange={onChangeHandler}
                            placeholder='Last Name'
                            required
                            className='border px-3 py-2'
                        />
                        <input
                            type="email"
                            name='email'
                            value={formData.email}
                            onChange={onChangeHandler}
                            placeholder='Email'
                            required
                            className='border px-3 py-2'
                        />
                        <input
                            type="text"
                            name='phone'
                            value={formData.phone}
                            onChange={onChangeHandler}
                            placeholder='Phone'
                            required
                            className='border px-3 py-2'
                        />
                        <input
                            type="text"
                            name='street'
                            value={formData.street}
                            onChange={onChangeHandler}
                            placeholder='Street'
                            required
                            className='border px-3 py-2'
                        />
                        <input
                            type="text"
                            name='city'
                            value={formData.city}
                            onChange={onChangeHandler}
                            placeholder='City'
                            required
                            className='border px-3 py-2'
                        />
                        <input
                            type="text"
                            name='state'
                            value={formData.state}
                            onChange={onChangeHandler}
                            placeholder='State'
                            required
                            className='border px-3 py-2'
                        />
                        <input
                            type="text"
                            name='zipcode'
                            value={formData.zipcode}
                            onChange={onChangeHandler}
                            placeholder='Zipcode'
                            required
                            className='border px-3 py-2'
                        />
                        <input
                            type="text"
                            name='country'
                            value={formData.country}
                            onChange={onChangeHandler}
                            placeholder='Country'
                            required
                            className='border px-3 py-2'
                        />
                    </div>

                    <div className="space-y-4">
                        <h3 className="text-xl font-semibold">Delivery Address</h3>
                        <p className="text-sm text-gray-600 -mt-2">
                            We need a map position to measure distance from the seller. You do not need to know latitude or longitude—use your device location or we can look up coordinates from your address.
                        </p>
                        <input
                            type="text"
                            name="deliveryAddress"
                            placeholder="Street, building, area (delivery address)"
                            value={deliveryInfo.deliveryAddress}
                            onChange={handleDeliveryChange}
                            className="input-field border px-3 py-2 w-full"
                            required
                        />
                        <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
                            <button
                                type="button"
                                onClick={useBrowserLocation}
                                disabled={geoLocating}
                                className="border border-black bg-white text-black px-4 py-2 rounded text-sm hover:bg-gray-50 disabled:opacity-50"
                            >
                                {geoLocating ? 'Getting location…' : 'Use my current location'}
                            </button>
                            <button
                                type="button"
                                onClick={geocodeFromAddressFields}
                                disabled={geoCoding}
                                className="border border-black bg-white text-black px-4 py-2 rounded text-sm hover:bg-gray-50 disabled:opacity-50"
                            >
                                {geoCoding ? 'Looking up…' : 'Look up from address'}
                            </button>
                        </div>
                        {deliveryInfo.deliveryLat && deliveryInfo.deliveryLng && (
                            <p className="text-sm text-green-800 bg-green-50 border border-green-200 rounded px-3 py-2">
                                Location set ({Number(deliveryInfo.deliveryLat).toFixed(5)}, {Number(deliveryInfo.deliveryLng).toFixed(5)}). Calculate the fee below.
                            </p>
                        )}
                        <button
                            type="button"
                            onClick={calculateDeliveryFee}
                            disabled={deliveryInfo.calculating}
                            className="bg-black text-white px-4 py-2 rounded w-full sm:w-auto"
                        >
                            {deliveryInfo.calculating ? 'Calculating...' : 'Calculate Delivery Fee'}
                        </button>
                        <details className="text-sm border rounded-md p-3 bg-gray-50">
                            <summary className="cursor-pointer font-medium text-gray-700">Advanced: enter latitude & longitude manually</summary>
                            <p className="text-gray-600 mt-2 mb-3">Only if you already have exact coordinates (e.g. from another map app).</p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <input
                                    type="number"
                                    name="deliveryLat"
                                    placeholder="Latitude"
                                    value={deliveryInfo.deliveryLat}
                                    onChange={handleDeliveryChange}
                                    className="border px-3 py-2 w-full"
                                    step="any"
                                />
                                <input
                                    type="number"
                                    name="deliveryLng"
                                    placeholder="Longitude"
                                    value={deliveryInfo.deliveryLng}
                                    onChange={handleDeliveryChange}
                                    className="border px-3 py-2 w-full"
                                    step="any"
                                />
                            </div>
                        </details>
                        {deliveryError && <p className="text-red-500 text-sm">{deliveryError}</p>}
                        {deliveryInfo.deliveryFee && (
                            <div className="mt-2 text-green-700">
                                <p>Distance: {deliveryInfo.deliveryDistanceKm} km</p>
                                <p>Delivery Fee: ₦{deliveryInfo.deliveryFee}</p>
                            </div>
                        )}
                    </div>

                    <div className='mt-10'>
                        <p className='font-medium'>Payment Method</p>
                        <div className='flex gap-5 mt-3'>
                            <div className='flex items-center gap-2'>
                                <input
                                    type="radio"
                                    name="payment"
                                    id="cod"
                                    checked={method === 'cod'}
                                    onChange={() => setMethod('cod')}
                                />
                                <label htmlFor="cod">Cash on Delivery</label>
                            </div>
                            <div className='flex items-center gap-2'>
                                <input
                                    type="radio"
                                    name="payment"
                                    id="stripe"
                                    checked={method === 'stripe'}
                                    onChange={() => setMethod('stripe')}
                                />
                                <label htmlFor="stripe">Stripe</label>
                            </div>
                            <div className='flex items-center gap-2'>
                                <input
                                    type="radio"
                                    name="payment"
                                    id="razorpay"
                                    checked={method === 'razorpay'}
                                    onChange={() => setMethod('razorpay')}
                                />
                                <label htmlFor="razorpay">Razorpay</label>
                            </div>
                        </div>
                    </div>

                    <CartTotal deliveryFeeOverride={deliveryInfo.deliveryFee} />

                    <button className='bg-black text-white text-sm my-8 px-8 py-3 hover:bg-gray-800'>
                        PLACE ORDER
                    </button>
                </form>
            </div>
        </div>
    )
}

export default PlaceOrder
