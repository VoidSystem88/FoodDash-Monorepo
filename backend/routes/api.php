<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');
    Route::get('/admin/users', function () {
        return response()->json(\App\Models\User::orderBy('created_at', 'desc')->get());
    });

    Route::patch('/admin/users/{user}/approve', function (\App\Models\User $user) {
        $user->update(['status' => 'approved']);
        return response()->json(['message' => 'User approved']);
    });

    Route::patch('/admin/users/{user}/disable', function (\App\Models\User $user) {
        $user->update(['status' => 'disabled']);
        return response()->json(['message' => 'User disabled']);
    });

    Route::delete('/admin/users/{user}', function (\App\Models\User $user) {
        $user->delete();
        return response()->json(['message' => 'User deleted']);
    });
Route::get('/ping', function () {
    return response()->json(['message' => 'Hello from Laravel Backend!']);
});

Route::post('/login', function (Request $request) {
    $request->validate([
        'email' => 'required|email',
        'password' => 'required',
    ]);

    $user = User::where('email', $request->email)->first();

    if (! $user || ! Hash::check($request->password, $user->password)) {
        return response()->json(['message' => 'Invalid credentials'], 401);
    }

    $token = $user->createToken('auth_token')->plainTextToken;

    return response()->json([
        'message' => 'Login successful',
        'user' => $user,
        'token' => $token,
    ]);
});
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/admin/stats', function () {
        return response()->json([
            'total_orders' => \App\Models\Order::count(),
            'delivered_orders' => \App\Models\Order::where('status', 'delivered')->count(),
            'total_sales' => \App\Models\Order::where('status', 'delivered')->sum('total_amount'),
            'total_users' => \App\Models\User::count(),
        ]);
    });
        Route::get('/admin/orders', function () {
        return response()->json(\App\Models\Order::with(['user', 'restaurant', 'rider.user'])->orderBy('created_at', 'desc')->get());
    });
});