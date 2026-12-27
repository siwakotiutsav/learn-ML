package np.com.siwakotiutsav.mlbyutsav;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SherpaTtsPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
