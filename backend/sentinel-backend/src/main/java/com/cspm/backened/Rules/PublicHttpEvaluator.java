package com.cspm.backened.Rules;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.stereotype.Component;

import com.cspm.backened.cloud.CloudResource;

@Component
public class PublicHttpEvaluator implements SecurityRuleEvaluator {

    private static final String RULE_ID =
            "CSPM-EC2-002";

    private static final Pattern HTTP_PUBLIC_PATTERN =
            Pattern.compile(
                    "\"fromPort\":80.*?"
                    + "\"toPort\":80.*?"
                    + "\"publicIpv4\":true"
            );

    @Override
    public boolean evaluate(CloudResource resource) {

        if (resource == null) {
            return false;
        }

        if (!"EC2".equalsIgnoreCase(
                resource.getResourceType())) {

            return false;
        }

        String configuration =
                resource.getConfiguration();

        if (configuration == null
                || configuration.isBlank()) {

            return false;
        }

        Matcher matcher =
                HTTP_PUBLIC_PATTERN.matcher(configuration);

        return matcher.find();
    }

    @Override
    public String getRuleId() {
        return RULE_ID;
    }
}