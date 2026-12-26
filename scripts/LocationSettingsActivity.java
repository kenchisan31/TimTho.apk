package vn.timtho.app;

import android.app.Activity;
import android.content.Intent;
import android.content.IntentSender;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.common.api.ResolvableApiException;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.LocationSettingsRequest;
import com.google.android.gms.location.Priority;

/** Opens the Android location settings resolution; never reads location data. */
public final class LocationSettingsActivity extends Activity {
    private static final int REQUEST_SETTINGS = 8041;
    private boolean waitingForResolution;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        Uri uri = getIntent().getData();
        if (!Intent.ACTION_VIEW.equals(getIntent().getAction()) || uri == null
                || !"timtho".equals(uri.getScheme()) || !"location-settings".equals(uri.getHost())) {
            finish();
            return;
        }
        waitingForResolution = state != null && state.getBoolean("waiting", false);
        if (waitingForResolution) return;
        if (GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(this) != ConnectionResult.SUCCESS) {
            openSystemSettings();
            return;
        }
        try {
            LocationRequest request = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 10000L).build();
            LocationSettingsRequest settings = new LocationSettingsRequest.Builder()
                    .addLocationRequest(request).build();
            LocationServices.getSettingsClient(this).checkLocationSettings(settings)
                    .addOnSuccessListener(this, result -> finish())
                    .addOnFailureListener(this, error -> {
                        if (error instanceof ResolvableApiException) {
                            try {
                                ((ResolvableApiException) error).startResolutionForResult(this, REQUEST_SETTINGS);
                                waitingForResolution = true;
                                return;
                            } catch (IntentSender.SendIntentException | RuntimeException ignored) { }
                        }
                        openSystemSettings();
                    });
        } catch (RuntimeException error) {
            openSystemSettings();
        }
    }

    private void openSystemSettings() {
        try {
            startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS));
        } catch (RuntimeException ignored) { }
        finish();
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == REQUEST_SETTINGS) finish();
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putBoolean("waiting", waitingForResolution);
    }
}
