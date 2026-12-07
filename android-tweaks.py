# Makes the Android app truly fullscreen: hides the status/navigation bars and
# lets the game draw under the camera notch. Run by the build after "cap sync".
import glob, re, sys

files = glob.glob("android/app/src/main/java/**/MainActivity.java", recursive=True)
if not files:
    sys.exit("MainActivity.java not found")
path = files[0]
src = open(path).read()
pkg = re.search(r"^package\s+([\w.]+);", src, re.M).group(1)

java = f"""package {pkg};

import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {{
    @Override
    public void onCreate(Bundle savedInstanceState) {{
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= 28) {{
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }}
        goImmersive();
    }}

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {{
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) goImmersive();
    }}

    private void goImmersive() {{
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }}
}}
"""
open(path, "w").write(java)
print("Fullscreen tweak applied to", path)
vg = "android/variables.gradle"
vsrc = open(vg).read()
vsrc = re.sub(r"minSdkVersion\s*=\s*\d+", "minSdkVersion = 24", vsrc)
open(vg, "w").write(vsrc)
print("minSdk set to 24")
