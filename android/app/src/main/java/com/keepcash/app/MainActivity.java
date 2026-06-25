package com.keepcash.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(KeepCashWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
