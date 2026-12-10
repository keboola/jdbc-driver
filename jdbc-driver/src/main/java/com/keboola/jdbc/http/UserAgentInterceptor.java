package com.keboola.jdbc.http;

import com.keboola.jdbc.config.DriverConfig;
import okhttp3.Interceptor;
import okhttp3.Response;

import java.io.IOException;

/**
 * Adds the driver {@code User-Agent} header to every request of an {@link okhttp3.OkHttpClient}.
 */
public final class UserAgentInterceptor implements Interceptor {

    @Override
    public Response intercept(Chain chain) throws IOException {
        return chain.proceed(chain.request().newBuilder()
                .header("User-Agent", DriverConfig.USER_AGENT)
                .build());
    }
}
