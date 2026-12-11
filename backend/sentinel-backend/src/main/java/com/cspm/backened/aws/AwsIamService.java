package com.cspm.backened.aws;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.services.iam.IamClient;
import software.amazon.awssdk.services.iam.model.*;

import java.util.ArrayList;
import java.util.List;

@Service
public class AwsIamService {

    private final AwsClientProvider awsClientProvider;

    public AwsIamService() {
        this.awsClientProvider = new AwsClientProvider();
    }

    @Autowired
    public AwsIamService(AwsClientProvider awsClientProvider) {
        this.awsClientProvider = awsClientProvider;
    }

    public record DiscoveredIamUser(
            String userName,
            String arn,
            String userId,
            boolean mfaActive,
            int mfaDevicesCount,
            boolean permissionDenied,
            String statusNote
    ) {}

    public record IamScanResult(
            List<DiscoveredIamUser> users,
            boolean permissionDenied,
            String errorMessage
    ) {}

    public IamScanResult getUsers() {
        List<DiscoveredIamUser> users = new ArrayList<>();

        try (IamClient iamClient = awsClientProvider.createIamClient()) {
            ListUsersResponse response = iamClient.listUsers();
            for (User user : response.users()) {
                String userName = user.userName();
                String arn = user.arn();
                String userId = user.userId();

                boolean mfaActive = false;
                int count = 0;
                boolean userPermDenied = false;
                String note = "MFA check complete";

                try {
                    ListMfaDevicesResponse mfaResponse = iamClient.listMFADevices(
                            ListMfaDevicesRequest.builder().userName(userName).build()
                    );
                    count = mfaResponse.mfaDevices().size();
                    mfaActive = count > 0;
                    if (!mfaActive) {
                        note = "No MFA devices registered for user";
                    }
                } catch (IamException e) {
                    userPermDenied = true;
                    note = "Permission denied: iam:ListMFADevices";
                }

                users.add(new DiscoveredIamUser(
                        userName,
                        arn,
                        userId,
                        mfaActive,
                        count,
                        userPermDenied,
                        note
                ));
            }

            return new IamScanResult(users, false, null);

        } catch (IamException e) {
            String msg = "IAM permission denied: iam:ListUsers (" + e.getMessage() + ")";
            return new IamScanResult(List.of(), true, msg);
        } catch (Exception e) {
            return new IamScanResult(List.of(), true, "IAM query error: " + e.getMessage());
        }
    }
}
